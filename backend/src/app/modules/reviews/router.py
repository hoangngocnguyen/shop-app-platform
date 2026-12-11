from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    Path,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.deps import (
    get_current_user,
    get_current_user_id,
    get_optional_current_user,
)
from src.app.core.response import ApiResponse, success_response
from src.app.modules.reviews.admin_router import admin_review_router
from src.app.modules.reviews.my_order_item_service import MyOrderItemReviewService
from src.app.modules.reviews.schema import (
    CreateReviewRequest,
    MyOrderItemReviewsResponse,
    MyOrderItemReviewState,
    ProductReviewListResponse,
    ReviewEligibilityResponse,
    ReviewQueryParams,
    ReviewResponse,
    UpdateReviewRequest,
)
from src.app.modules.reviews.service import ReviewService
from src.app.modules.users.model import User

customer_router = APIRouter(tags=["Reviews"])

PRIVILEGED_REVIEW_ROLES = {"ADMIN", "STAFF"}


def _is_privileged_user(user: User | None) -> bool:
    """Kiểm tra người dùng có vai trò ADMIN hoặc STAFF hay không."""
    if not user or not user.role:
        return False
    return user.role.code.upper() in PRIVILEGED_REVIEW_ROLES


@customer_router.post(
    "/reviews",
    response_model=ApiResponse[ReviewResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Tạo đánh giá sản phẩm mới",
    description="Tạo đánh giá cho một OrderItem thuộc đơn hàng đã hoàn thành (multipart/form-data).",
)
async def create_review(
    order_item_id: int = Form(..., gt=0, description="ID chi tiết đơn hàng"),
    rating: int = Form(..., ge=1, le=5, description="Số sao đánh giá (1 đến 5)"),
    comment: str | None = Form(
        default=None,
        max_length=500,
        description="Nội dung bình luận (tối đa 500 ký tự)",
    ),
    images: list[UploadFile] = File(
        default_factory=list,
        description="Danh sách ảnh đính kèm (tối đa 3 ảnh, mỗi ảnh <= 5MB)",
    ),
    db: Session = Depends(get_db),
    user_id: UUID = Depends(get_current_user_id),
) -> ApiResponse[ReviewResponse]:
    payload = CreateReviewRequest(
        order_item_id=order_item_id,
        rating=rating,
        comment=comment,
    )
    review = await ReviewService.create_review(
        db=db,
        user_id=user_id,
        payload=payload,
        images=images,
    )
    return success_response(
        data=ReviewResponse.model_validate(review),
        message="Tạo đánh giá sản phẩm thành công",
    )


@customer_router.get(
    "/reviews/my-order-items",
    response_model=ApiResponse[MyOrderItemReviewsResponse],
    summary="Danh sách sản phẩm trong đơn hàng cần/đã đánh giá của tôi",
)
def get_my_order_items(
    state: MyOrderItemReviewState = MyOrderItemReviewState.PENDING,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    user_id: UUID = Depends(get_current_user_id),
) -> ApiResponse[MyOrderItemReviewsResponse]:
    result = MyOrderItemReviewService.list_items(db, user_id, state, page, page_size)
    return success_response(
        data=result, message="Lấy danh sách sản phẩm đánh giá thành công"
    )


@customer_router.get(
    "/products/{product_id}/reviews",
    response_model=ApiResponse[ProductReviewListResponse],
    status_code=status.HTTP_200_OK,
    summary="Lấy danh sách đánh giá của sản phẩm",
    description=(
        "Khách / User thường chỉ xem các đánh giá VISIBLE. "
        "ADMIN / STAFF xem được cả VISIBLE và HIDDEN kèm `user_id`, `order_id`, `order_item_id`, `status` "
        "để quản lý trực tiếp ngay dưới trang sản phẩm."
    ),
)
def get_product_reviews(
    product_id: int = Path(..., gt=0, description="ID sản phẩm"),
    query_params: ReviewQueryParams = Depends(),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
) -> ApiResponse[ProductReviewListResponse]:
    result = ReviewService.get_product_reviews(
        db=db,
        product_id=product_id,
        query_params=query_params,
        is_privileged=_is_privileged_user(current_user),
        current_user_id=current_user.user_id if current_user else None,
    )
    return success_response(data=result, message="Lấy danh sách đánh giá thành công")


@customer_router.get(
    "/products/{product_id}/review-eligibility",
    response_model=ApiResponse[ReviewEligibilityResponse],
    status_code=status.HTTP_200_OK,
    summary="Kiểm tra quyền đánh giá sản phẩm của người dùng hiện tại",
    description="Trả về `can_review=true` và `order_item_id` nếu người dùng đã mua sản phẩm ở đơn hoàn thành nhưng chưa đánh giá.",
)
def get_product_review_eligibility(
    product_id: int = Path(..., gt=0, description="ID sản phẩm"),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
) -> ApiResponse[ReviewEligibilityResponse]:
    result = ReviewService.check_product_review_eligibility(
        db=db,
        product_id=product_id,
        user_id=current_user.user_id if current_user else None,
    )
    return success_response(
        data=result,
        message="Kiểm tra điều kiện đánh giá thành công",
    )


@customer_router.get(
    "/order-items/{order_item_id}/review",
    response_model=ApiResponse[ReviewResponse | None],
    status_code=status.HTTP_200_OK,
    summary="Lấy chi tiết đánh giá của một OrderItem",
    description="Kiểm tra và trả về đánh giá của OrderItem (hoặc null nếu chưa đánh giá).",
)
def get_order_item_review(
    order_item_id: int = Path(..., gt=0, description="ID chi tiết đơn hàng"),
    db: Session = Depends(get_db),
    user_id: UUID = Depends(get_current_user_id),
) -> ApiResponse[ReviewResponse | None]:
    review = ReviewService.get_order_item_review(
        db=db,
        user_id=user_id,
        order_item_id=order_item_id,
    )
    return success_response(
        data=ReviewResponse.model_validate(review) if review else None,
        message="Lấy chi tiết đánh giá thành công",
    )


@customer_router.patch(
    "/reviews/{review_id}",
    response_model=ApiResponse[ReviewResponse],
    status_code=status.HTTP_200_OK,
    summary="Cập nhật đánh giá sản phẩm",
    description="Cập nhật số sao, bình luận hoặc ảnh của đánh giá (tối đa 1 lần chỉnh sửa).",
)
async def update_review(
    review_id: int = Path(..., gt=0, description="ID đánh giá"),
    rating: int | None = Form(
        default=None, ge=1, le=5, description="Số sao mới (1 đến 5)"
    ),
    comment: str | None = Form(
        default=None,
        max_length=500,
        description="Nội dung bình luận mới (tối đa 500 ký tự)",
    ),
    keep_image_urls: list[str] | None = Form(
        default=None,
        description="Danh sách URL ảnh cũ giữ lại",
    ),
    new_images: list[UploadFile] = File(
        default_factory=list,
        description="Danh sách ảnh mới tải lên (tổng ảnh giữ lại + ảnh mới <= 3)",
    ),
    db: Session = Depends(get_db),
    user_id: UUID = Depends(get_current_user_id),
) -> ApiResponse[ReviewResponse]:
    payload = UpdateReviewRequest(
        rating=rating,
        comment=comment,
        keep_image_urls=keep_image_urls,
    )
    updated_review = await ReviewService.update_review(
        db=db,
        review_id=review_id,
        user_id=user_id,
        payload=payload,
        new_images=new_images,
    )
    return success_response(
        data=ReviewResponse.model_validate(updated_review),
        message="Cập nhật đánh giá thành công",
    )


@customer_router.delete(
    "/reviews/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Xóa đánh giá sản phẩm",
    description="Người dùng tự xóa đánh giá của mình hoặc Admin/Staff xóa đánh giá vi phạm.",
)
async def delete_review(
    review_id: int = Path(..., gt=0, description="ID đánh giá"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    await ReviewService.delete_review(
        db=db,
        review_id=review_id,
        user_id=current_user.user_id,
        is_privileged=_is_privileged_user(current_user),
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


router = APIRouter()
router.include_router(customer_router)
router.include_router(admin_review_router)
