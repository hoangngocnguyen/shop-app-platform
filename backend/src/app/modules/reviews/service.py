import asyncio
import logging
import os
from decimal import ROUND_HALF_UP, Decimal
from urllib.parse import urlparse
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from src.app.core.exceptions import (
    BadRequestException,
    DuplicateException,
    ForbiddenException,
    NotFoundException,
)
from src.app.modules.media.cloudinary_folders import REVIEW
from src.app.modules.media.service import MediaService
from src.app.modules.orders.enums.order_enums import OrderStatus
from src.app.modules.orders.model import OrderDetail
from src.app.modules.products.model import Product
from src.app.modules.reviews.model import Review
from src.app.modules.reviews.query_service import ReviewQueryService
from src.app.modules.reviews.schema import (
    ALLOWED_REVIEW_IMAGE_TYPES,
    MAX_REVIEW_IMAGE_SIZE_BYTES,
    MAX_REVIEW_IMAGES,
    CreateReviewRequest,
    OrderReviewsResponse,
    ProductReviewListResponse,
    ReviewEligibilityResponse,
    ReviewQueryParams,
    ReviewStatus,
    UpdateReviewRequest,
    UpdateReviewStatusRequest,
)

logger = logging.getLogger(__name__)

# Đuôi file ảnh hợp lệ (dùng kèm content_type khi kiểm tra file upload)
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# Danh sách từ khóa vi phạm cộng đồng cơ bản (có thể mở rộng từ DB/config sau)
BANNED_REVIEW_KEYWORDS: tuple[str, ...] = (
    "lừa đảo",
    "đồ đểu",
    "scam",
)


class ReviewService:
    """Service xử lý toàn bộ nghiệp vụ Đánh giá sản phẩm (Reviews)."""

    # ==========================================================================
    # PRIVATE HELPERS
    # ==========================================================================
    @staticmethod
    def _validate_comment_content(comment: str | None) -> None:
        """Kiểm tra bình luận có chứa từ khóa vi phạm cộng đồng hay không."""
        if not comment:
            return
        lowered = comment.lower()
        for keyword in BANNED_REVIEW_KEYWORDS:
            if keyword in lowered:
                raise BadRequestException(
                    message="Nội dung đánh giá chứa từ khóa vi phạm tiêu chuẩn cộng đồng",
                    error_code="INAPPROPRIATE_CONTENT",
                    errors={"comment": "Nội dung chứa từ khóa không phù hợp"},
                )

    @staticmethod
    async def _validate_upload_images(
        files: list[UploadFile] | None,
    ) -> list[UploadFile]:
        """
        Kiểm tra danh sách file ảnh trước khi upload lên Cloudinary:
        - Loại bỏ file rỗng (không có filename)
        - Kiểm tra định dạng (content_type & extension)
        - Kiểm tra kích thước tối đa 5MB/file
        """
        if not files:
            return []

        valid_files = [f for f in files if f is not None and f.filename]
        if len(valid_files) > MAX_REVIEW_IMAGES:
            raise BadRequestException(
                message=f"Tổng số ảnh đính kèm không được vượt quá {MAX_REVIEW_IMAGES} ảnh",
                error_code="TOO_MANY_IMAGES",
            )

        for file in valid_files:
            content_type = (file.content_type or "").lower()
            _, ext = os.path.splitext((file.filename or "").lower())

            if (
                content_type not in ALLOWED_REVIEW_IMAGE_TYPES
                or ext not in ALLOWED_IMAGE_EXTENSIONS
            ):
                raise BadRequestException(
                    message=(
                        f"File '{file.filename}' không đúng định dạng. "
                        "Chỉ chấp nhận: jpg, jpeg, png, webp."
                    ),
                    error_code="INVALID_IMAGE_FORMAT",
                )

            file_bytes = await file.read()
            await file.seek(0)
            if len(file_bytes) > MAX_REVIEW_IMAGE_SIZE_BYTES:
                raise BadRequestException(
                    message=f"File '{file.filename}' vượt quá dung lượng tối đa 5MB",
                    error_code="IMAGE_TOO_LARGE",
                )

        return valid_files

    @classmethod
    async def _upload_review_images(cls, files: list[UploadFile]) -> list[str]:
        """Upload validated review images concurrently while preserving file order."""
        if not files:
            return []

        results = await asyncio.gather(
            *(MediaService.upload_image(file=file, folder=REVIEW) for file in files),
            return_exceptions=True,
        )
        uploaded_urls = [
            result["url"]
            for result in results
            if not isinstance(result, BaseException) and result.get("url")
        ]
        errors = [result for result in results if isinstance(result, BaseException)]
        if errors:
            if uploaded_urls:
                await cls._delete_storage_images_safely(uploaded_urls)
            raise errors[0]
        return uploaded_urls

    @staticmethod
    def _extract_cloudinary_public_id(image_url: str) -> str | None:
        """
        Trích xuất Cloudinary public_id từ secure_url để phục vụ xóa file.
        VD: https://res.cloudinary.com/demo/image/upload/v1700000000/shop-app-platform/reviews/abc.jpg
        -> shop-app-platform/reviews/abc
        """
        try:
            parsed = urlparse(image_url)
            marker = "/upload/"
            if marker not in parsed.path:
                return None

            after_upload = parsed.path.split(marker, 1)[1].lstrip("/")
            parts = after_upload.split("/")
            if parts and parts[0].startswith("v") and parts[0][1:].isdigit():
                parts = parts[1:]

            if not parts:
                return None

            public_id_with_ext = "/".join(parts)
            public_id, _ = os.path.splitext(public_id_with_ext)
            return public_id or None
        except Exception:
            return None

    @classmethod
    async def _delete_storage_images_safely(cls, urls: list[str]) -> None:
        """Xóa danh sách ảnh trên Cloudinary, bọc try/except để không làm lỗi response chính."""
        for url in urls:
            public_id = cls._extract_cloudinary_public_id(url)
            if not public_id:
                continue
            try:
                await MediaService.delete_image(public_id=public_id)
            except Exception as exc:
                logger.warning("Không thể xóa ảnh review cũ '%s': %s", url, exc)

    @staticmethod
    def _recalculate_product_rating(db: Session, product_id: int) -> None:
        """Tính lại điểm đánh giá trung bình (rating) cho sản phẩm từ các review VISIBLE."""
        avg_rating = db.scalar(
            select(func.avg(Review.rating))
            .where(Review.product_id == product_id)
            .where(Review.status == ReviewStatus.VISIBLE.value)
        )

        product = db.get(Product, product_id)
        if not product:
            return

        if avg_rating is None:
            product.rating = Decimal("0.00")
        else:
            product.rating = Decimal(str(avg_rating)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )

    @staticmethod
    def _normalize_kept_image_urls(
        keep_image_urls: list[str] | None,
        existing_images: list[str] | None,
    ) -> list[str]:
        """
        Chuẩn hóa danh sách ảnh cũ giữ lại khi cập nhật review:
        - Nếu None hoặc [] -> coi như xóa toàn bộ ảnh cũ ([])
        - Chỉ giữ URL thực sự thuộc review.images, loại trùng lặp, giữ nguyên thứ tự
        """
        if not keep_image_urls:
            return []

        existing_set = set(existing_images or [])
        kept: list[str] = []
        seen: set[str] = set()

        for url in keep_image_urls:
            if url in existing_set and url not in seen:
                kept.append(url)
                seen.add(url)

        return kept

    @staticmethod
    def _get_review_or_404(db: Session, review_id: int) -> Review:
        """Lấy chi tiết review theo ID hoặc ném NotFoundException."""
        review = db.get(Review, review_id)
        if not review:
            raise NotFoundException(
                resource="Đánh giá",
                id_or_slug=review_id,
                message=f"Đánh giá với ID {review_id} không tồn tại",
            )
        return review

    # ==========================================================================
    # 1. TẠO ĐÁNH GIÁ MỚI (POST /api/v1/reviews)
    # ==========================================================================
    @classmethod
    async def create_review(
        cls,
        db: Session,
        user_id: UUID,
        payload: CreateReviewRequest,
        images: list[UploadFile] | None = None,
    ) -> Review:
        """
        Tạo đánh giá mới cho một OrderItem thuộc đơn hàng đã hoàn thành (Completed).
        Mỗi OrderItem chỉ được đánh giá 1 lần.
        """
        order_item = db.scalar(
            select(OrderDetail)
            .options(joinedload(OrderDetail.order))
            .where(OrderDetail.order_detail_id == payload.order_item_id)
        )
        if not order_item or not order_item.order:
            raise NotFoundException(
                resource="Chi tiết đơn hàng",
                id_or_slug=payload.order_item_id,
            )

        if order_item.order.user_id != user_id:
            raise ForbiddenException(
                message="Bạn không có quyền đánh giá sản phẩm từ đơn hàng của người khác"
            )

        if order_item.order.status != OrderStatus.COMPLETED.value:
            raise BadRequestException(
                message="Chỉ có thể đánh giá sản phẩm thuộc đơn hàng đã hoàn thành",
                error_code="ORDER_NOT_REVIEWABLE",
            )

        existing_review = db.scalar(
            select(Review).where(Review.order_item_id == payload.order_item_id)
        )
        if existing_review:
            raise DuplicateException(
                field="order_item_id",
                value=payload.order_item_id,
                message="Sản phẩm trong đơn hàng này đã được đánh giá trước đó",
            )

        cls._validate_comment_content(payload.comment)
        valid_files = await cls._validate_upload_images(images)
        uploaded_urls = await cls._upload_review_images(valid_files)

        try:
            new_review = Review(
                order_item_id=order_item.order_detail_id,
                product_id=order_item.product_id,
                user_id=user_id,
                rating=payload.rating,
                comment=payload.comment,
                images=uploaded_urls,
                status=ReviewStatus.VISIBLE.value,
            )
            db.add(new_review)
            db.flush()

            cls._recalculate_product_rating(db=db, product_id=order_item.product_id)
            db.commit()
            db.refresh(new_review)
            return new_review
        except Exception:
            db.rollback()
            if uploaded_urls:
                await cls._delete_storage_images_safely(uploaded_urls)
            raise

    # ==========================================================================
    # 2. DANH SÁCH ĐÁNH GIÁ SẢN PHẨM (GET /api/v1/products/{product_id}/reviews)
    # ==========================================================================
    @staticmethod
    def get_product_reviews(
        db: Session,
        product_id: int,
        query_params: ReviewQueryParams,
        is_privileged: bool = False,
        current_user_id: UUID | None = None,
    ) -> ProductReviewListResponse:
        return ReviewQueryService.get_product_reviews(
            db, product_id, query_params, is_privileged, current_user_id
        )

    @staticmethod
    def get_order_item_review(
        db: Session, user_id: UUID, order_item_id: int
    ) -> Review | None:
        return ReviewQueryService.get_order_item_review(db, user_id, order_item_id)

    @classmethod
    async def update_review(
        cls,
        db: Session,
        review_id: int,
        user_id: UUID,
        payload: UpdateReviewRequest,
        new_images: list[UploadFile] | None = None,
    ) -> Review:
        """
        Cập nhật đánh giá của người dùng hiện tại (chỉ cho phép chỉnh sửa 1 lần).
        Hỗ trợ giữ ảnh cũ (keep_image_urls) và thêm ảnh mới (new_images), tối đa 3 ảnh.
        """
        review = cls._get_review_or_404(db=db, review_id=review_id)

        if review.user_id != user_id:
            raise ForbiddenException(
                message="Bạn không có quyền chỉnh sửa đánh giá này"
            )

        if review.edit_count >= 1:
            raise BadRequestException(
                message="Mỗi đánh giá chỉ được phép chỉnh sửa tối đa 1 lần",
                error_code="REVIEW_EDIT_LIMIT_EXCEEDED",
            )

        cls._validate_comment_content(payload.comment)

        old_images = list(review.images or [])
        kept_urls = cls._normalize_kept_image_urls(
            keep_image_urls=payload.keep_image_urls,
            existing_images=old_images,
        )

        valid_new_files = [
            f for f in (new_images or []) if f is not None and f.filename
        ]
        if len(kept_urls) + len(valid_new_files) > MAX_REVIEW_IMAGES:
            raise BadRequestException(
                message=f"Tổng số ảnh sau khi cập nhật tối đa là {MAX_REVIEW_IMAGES} ảnh",
                error_code="TOO_MANY_IMAGES",
            )

        validated_files = await cls._validate_upload_images(valid_new_files)

        uploaded_urls = await cls._upload_review_images(validated_files)

        final_images = kept_urls + uploaded_urls

        if payload.rating is not None:
            review.rating = payload.rating
        if payload.comment is not None:
            review.comment = payload.comment
        review.images = final_images
        review.edit_count += 1

        db.flush()
        cls._recalculate_product_rating(db=db, product_id=review.product_id)
        db.commit()
        db.refresh(review)

        final_set = set(final_images)
        removed_urls = [url for url in old_images if url not in final_set]
        if removed_urls:
            await cls._delete_storage_images_safely(removed_urls)

        return review

    # ==========================================================================
    # 5. ẨN / HIỆN ĐÁNH GIÁ (PATCH /api/v1/reviews/{review_id}/status - ADMIN/STAFF)
    # ==========================================================================
    @classmethod
    def update_review_status(
        cls,
        db: Session,
        review_id: int,
        payload: UpdateReviewStatusRequest,
    ) -> Review:
        """Admin / Staff ẩn (HIDDEN) hoặc hiện (VISIBLE) đánh giá và tính lại rating sản phẩm."""
        review = cls._get_review_or_404(db=db, review_id=review_id)
        review.status = payload.status.value

        db.flush()
        cls._recalculate_product_rating(db=db, product_id=review.product_id)
        db.commit()
        db.refresh(review)
        return review

    # ==========================================================================
    # 6. XÓA ĐÁNH GIÁ (DELETE /api/v1/reviews/{review_id})
    # ==========================================================================
    @classmethod
    async def delete_review(
        cls,
        db: Session,
        review_id: int,
        user_id: UUID,
        is_privileged: bool = False,
    ) -> None:
        """
        Xóa đánh giá (User tự xóa đánh giá của mình hoặc Admin/Staff xóa đánh giá vi phạm).
        """
        review = cls._get_review_or_404(db=db, review_id=review_id)

        if not is_privileged and review.user_id != user_id:
            raise ForbiddenException(message="Bạn không có quyền xóa đánh giá này")

        product_id = review.product_id
        old_images = list(review.images or [])

        db.delete(review)
        db.flush()
        cls._recalculate_product_rating(db=db, product_id=product_id)
        db.commit()

        if old_images:
            await cls._delete_storage_images_safely(old_images)

    # ==========================================================================
    # 7. XEM ĐÁNH GIÁ THEO ĐƠN HÀNG (Dùng trong Quản lý Đơn hàng - ADMIN/STAFF)
    # ==========================================================================
    @staticmethod
    def get_order_reviews(db: Session, order_id: str) -> OrderReviewsResponse:
        return ReviewQueryService.get_order_reviews(db, order_id)

    @staticmethod
    def check_product_review_eligibility(
        db: Session, product_id: int, user_id: UUID | None
    ) -> ReviewEligibilityResponse:
        return ReviewQueryService.check_product_review_eligibility(
            db, product_id, user_id
        )
