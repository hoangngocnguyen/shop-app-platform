import math
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload
from pydantic import HttpUrl

from src.app.core.exceptions import ForbiddenException, NotFoundException
from src.app.modules.orders.enums.order_enums import OrderStatus
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.products.model import Product
from src.app.modules.reviews.model import Review
from src.app.modules.reviews.schema import (
    OrderItemReviewDetail,
    OrderReviewsResponse,
    ProductReviewListResponse,
    RatingBreakdownItem,
    ReviewEligibilityResponse,
    ReviewItemResponse,
    ReviewQueryParams,
    ReviewResponse,
    ReviewStatus,
)

REVIEWABLE_ORDER_STATUSES = {OrderStatus.COMPLETED.value}


class ReviewQueryService:
    """Read-only review queries, separated from review mutations."""
    @staticmethod
    def get_product_reviews(
        db: Session,
        product_id: int,
        query_params: ReviewQueryParams,
        is_privileged: bool = False,
        current_user_id: UUID | None = None,
    ) -> ProductReviewListResponse:
        """
        Lấy danh sách đánh giá của sản phẩm:
        - Khách / User thường: chỉ xem review VISIBLE, ẩn thông tin quản trị.
        - Admin / Staff (`is_privileged=True`): xem cả VISIBLE và HIDDEN (có thể lọc theo `status`),
          kèm `user_id`, `order_id`, `order_item_id`, `status` để quản lý trực tiếp.
        """
        product = db.get(Product, product_id)
        if not product:
            raise NotFoundException(resource="Sản phẩm", id_or_slug=product_id)

        grouped_counts = db.execute(
            select(Review.rating, func.count(Review.review_id))
            .where(Review.product_id == product_id)
            .where(Review.status == ReviewStatus.VISIBLE.value)
            .group_by(Review.rating)
        ).all()
        counts_map = {int(r): int(c) for r, c in grouped_counts}
        total_reviews = sum(counts_map.values())
        average_rating = (
            round(sum(r * c for r, c in counts_map.items()) / total_reviews, 1)
            if total_reviews > 0
            else 0.0
        )
        rating_breakdown = [
            RatingBreakdownItem(
                rating=star,
                count=counts_map.get(star, 0),
                percentage=(
                    round((counts_map.get(star, 0) / total_reviews) * 100, 1)
                    if total_reviews > 0
                    else 0.0
                ),
            )
            for star in (5, 4, 3, 2, 1)
        ]

        base_stmt = (
            select(Review)
            .options(joinedload(Review.user), joinedload(Review.order_item))
            .where(Review.product_id == product_id)
        )

        if is_privileged:
            if query_params.status is not None:
                base_stmt = base_stmt.where(Review.status == query_params.status.value)
        else:
            base_stmt = base_stmt.where(Review.status == ReviewStatus.VISIBLE.value)

        if query_params.rating is not None:
            base_stmt = base_stmt.where(Review.rating == query_params.rating)

        if query_params.has_images is True:
            base_stmt = base_stmt.where(func.json_array_length(Review.images) > 0)

        count_stmt = select(func.count()).select_from(
            base_stmt.order_by(None).subquery()
        )
        total_elements = db.scalar(count_stmt) or 0

        total_pages = (
            math.ceil(total_elements / query_params.page_size)
            if total_elements > 0
            else 0
        )

        reviews = list(
            db.scalars(
                base_stmt.order_by(Review.created_at.desc(), Review.review_id.desc())
                .offset(query_params.offset)
                .limit(query_params.page_size)
            ).all()
        )

        items = [
            ReviewItemResponse(
                review_id=r.review_id,
                reviewer_name=(
                    (r.user.name or r.user.username or "Người dùng")
                    if r.user
                    else "Người dùng"
                ),
                reviewer_avatar=r.user.avatar_url if r.user else None,
                variant_name=None,
                rating=r.rating,
                comment=r.comment,
                images=[HttpUrl(url) for url in (r.images or [])],
                created_at=r.created_at,
                is_owner=bool(current_user_id and r.user_id == current_user_id),
                can_edit=bool(
                    current_user_id
                    and r.user_id == current_user_id
                    and r.edit_count < 1
                ),
                user_id=r.user_id if is_privileged else None,
                order_id=(
                    (r.order_item.order_id if r.order_item else None)
                    if is_privileged
                    else None
                ),
                order_item_id=(
                    r.order_item_id
                    if (
                        is_privileged
                        or (current_user_id and r.user_id == current_user_id)
                    )
                    else None
                ),
                status=ReviewStatus(r.status) if is_privileged else None,
            )
            for r in reviews
        ]

        return ProductReviewListResponse(
            product_id=product_id,
            total_reviews=total_reviews,
            average_rating=average_rating,
            rating_breakdown=rating_breakdown,
            page=query_params.page,
            page_size=query_params.page_size,
            total_elements=total_elements,
            total_pages=total_pages,
            items=items,
        )

    # ==========================================================================
    # 3. CHI TIẾT ĐÁNH GIÁ THEO ORDER ITEM (GET /api/v1/order-items/{order_item_id}/review)
    # ==========================================================================
    @staticmethod
    def get_order_item_review(
        db: Session,
        user_id: UUID,
        order_item_id: int,
    ) -> Review | None:
        """
        Kiểm tra và lấy chi tiết đánh giá của một OrderItem thuộc user hiện tại.
        Trả về None nếu OrderItem chưa được đánh giá.
        """
        order_item = db.scalar(
            select(OrderDetail)
            .options(joinedload(OrderDetail.order))
            .where(OrderDetail.order_detail_id == order_item_id)
        )
        if not order_item or not order_item.order:
            raise NotFoundException(
                resource="Chi tiết đơn hàng",
                id_or_slug=order_item_id,
            )

        if order_item.order.user_id != user_id:
            raise ForbiddenException(
                message="Bạn không có quyền xem đánh giá của đơn hàng này"
            )

        return db.scalar(select(Review).where(Review.order_item_id == order_item_id))

    # ==========================================================================
    # 4. CẬP NHẬT ĐÁNH GIÁ (PATCH /api/v1/reviews/{review_id})
    # ==========================================================================
    @staticmethod
    def get_order_reviews(
        db: Session,
        order_id: str,
    ) -> OrderReviewsResponse:
        """
        Lấy danh sách sản phẩm trong đơn hàng kèm đánh giá tương ứng (nếu đã đánh giá)
        để Admin / Staff xem trực tiếp trong trang Quản lý Đơn hàng.
        """
        order = db.scalar(
            select(Order)
            .options(joinedload(Order.order_details).joinedload(OrderDetail.product))
            .where(Order.order_id == order_id)
        )
        if not order:
            raise NotFoundException(resource="Đơn hàng", id_or_slug=order_id)

        detail_ids = [d.order_detail_id for d in order.order_details]
        reviews_by_item: dict[int, Review] = {}
        if detail_ids:
            reviews = db.scalars(
                select(Review).where(Review.order_item_id.in_(detail_ids))
            ).all()
            reviews_by_item = {r.order_item_id: r for r in reviews}

        items = [
            OrderItemReviewDetail(
                order_item_id=detail.order_detail_id,
                product_id=detail.product_id,
                product_name=detail.product.product_name if detail.product else None,
                quantity=detail.quantity,
                price=detail.price,
                review=(
                    ReviewResponse.model_validate(
                        reviews_by_item[detail.order_detail_id]
                    )
                    if detail.order_detail_id in reviews_by_item
                    else None
                ),
            )
            for detail in order.order_details
        ]

        return OrderReviewsResponse(
            order_id=order.order_id,
            order_status=order.status,
            user_id=order.user_id,
            items=items,
        )

    @staticmethod
    def check_product_review_eligibility(
        db: Session,
        product_id: int,
        user_id: UUID | None,
    ) -> ReviewEligibilityResponse:
        """
        Kiểm tra người dùng hiện tại có OrderItem nào thuộc đơn hàng COMPLETED
        của sản phẩm `product_id` mà chưa từng được đánh giá hay không.
        """
        if user_id is None:
            return ReviewEligibilityResponse(can_review=False, order_item_id=None)

        eligible_detail_id = db.scalar(
            select(OrderDetail.order_detail_id)
            .join(Order, OrderDetail.order_id == Order.order_id)
            .outerjoin(Review, Review.order_item_id == OrderDetail.order_detail_id)
            .where(Order.user_id == user_id)
            .where(Order.status.in_(REVIEWABLE_ORDER_STATUSES))
            .where(OrderDetail.product_id == product_id)
            .where(Review.review_id.is_(None))
            .order_by(Order.order_date.desc(), OrderDetail.order_detail_id.desc())
            .limit(1)
        )

        if eligible_detail_id is None:
            return ReviewEligibilityResponse(can_review=False, order_item_id=None)

        return ReviewEligibilityResponse(
            can_review=True,
            order_item_id=eligible_detail_id,
        )

