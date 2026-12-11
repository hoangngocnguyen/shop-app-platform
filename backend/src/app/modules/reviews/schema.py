from datetime import datetime
from decimal import Decimal
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, PositiveInt, field_validator

from src.app.core.pagination import PaginationParams

# Hằng số validation cho ảnh đánh giá (dùng chung ở Router / Service)
MAX_REVIEW_IMAGES = 3
MAX_REVIEW_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5MB
ALLOWED_REVIEW_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


class ReviewStatus(str, Enum):
    """Trạng thái hiển thị của đánh giá sản phẩm."""

    VISIBLE = "VISIBLE"
    HIDDEN = "HIDDEN"


class MyOrderItemReviewState(str, Enum):
    PENDING = "PENDING"
    REVIEWED = "REVIEWED"


# ==============================================================================
# 1. BASE & QUERY SCHEMAS
# ==============================================================================
class ReviewBase(BaseModel):
    """Các thuộc tính cơ bản dùng chung cho đánh giá sản phẩm."""

    rating: int = Field(
        ...,
        ge=1,
        le=5,
        description="Điểm đánh giá từ 1 đến 5 sao",
        examples=[5],
    )
    comment: str | None = Field(
        default=None,
        max_length=500,
        description="Nội dung bình luận (tối đa 500 ký tự)",
        examples=["Sản phẩm chất lượng tốt, đóng gói cẩn thận."],
    )

    model_config = ConfigDict(str_strip_whitespace=True)

    @field_validator("comment", mode="before")
    @classmethod
    def normalize_empty_comment(cls, value: object) -> object:
        """Chuyển chuỗi rỗng hoặc toàn khoảng trắng thành None."""
        if isinstance(value, str) and not value.strip():
            return None
        return value


class ReviewQueryParams(PaginationParams):
    """Query params lọc và phân trang danh sách đánh giá sản phẩm."""

    rating: int | None = Field(
        default=None,
        ge=1,
        le=5,
        description="Lọc theo số sao (1 đến 5)",
        examples=[5],
    )
    has_images: bool | None = Field(
        default=None,
        description="True chỉ lấy các đánh giá có ít nhất 1 ảnh",
        examples=[True],
    )
    status: ReviewStatus | None = Field(
        default=None,
        description="Lọc theo trạng thái VISIBLE/HIDDEN (chỉ áp dụng cho ADMIN / STAFF)",
    )


# ==============================================================================
# 2. REQUEST SCHEMAS
# ==============================================================================
class CreateReviewRequest(ReviewBase):
    """
    Schema cho Request Form khi TẠO MỚI đánh giá (POST /api/v1/reviews).
    Lưu ý: Endpoint sử dụng multipart/form-data, trường `images: list[UploadFile]`
    được khai báo riêng qua `File()` tại Router.
    """

    order_item_id: PositiveInt = Field(
        ...,
        description="ID chi tiết đơn hàng (order_details.order_detail_id)",
        examples=[101],
    )


class UpdateReviewRequest(BaseModel):
    """
    Schema cho Request Form khi CẬP NHẬT đánh giá (PATCH /api/v1/reviews/{review_id}).
    Lưu ý: Endpoint sử dụng multipart/form-data, trường `new_images: list[UploadFile]`
    được khai báo riêng qua `File()` tại Router.
    """

    rating: int | None = Field(
        default=None,
        ge=1,
        le=5,
        description="Điểm đánh giá mới từ 1 đến 5 sao",
        examples=[4],
    )
    comment: str | None = Field(
        default=None,
        max_length=500,
        description="Nội dung bình luận mới (tối đa 500 ký tự)",
        examples=["Cập nhật lại đánh giá sau 1 tuần sử dụng."],
    )
    keep_image_urls: list[str] | None = Field(
        default=None,
        description="Danh sách URL ảnh cũ muốn giữ lại (None hoặc [] sẽ xóa toàn bộ ảnh cũ)",
        examples=[["https://res.cloudinary.com/demo/image/upload/v1/reviews/101_1.jpg"]],
    )

    model_config = ConfigDict(str_strip_whitespace=True)

    @field_validator("comment", mode="before")
    @classmethod
    def normalize_empty_comment(cls, value: object) -> object:
        """Chuyển chuỗi rỗng hoặc toàn khoảng trắng thành None."""
        if isinstance(value, str) and not value.strip():
            return None
        return value


class UpdateReviewStatusRequest(BaseModel):
    """Dữ liệu Admin/Staff cập nhật trạng thái hiển thị của đánh giá (VISIBLE / HIDDEN)."""

    status: ReviewStatus = Field(..., description="Trạng thái mới của đánh giá")


# ==============================================================================
# 3. RESPONSE SCHEMAS
# ==============================================================================
class ReviewResponse(ReviewBase):
    """Schema trả về chi tiết đánh giá sau khi tạo, cập nhật hoặc kiểm tra theo OrderItem."""

    review_id: PositiveInt = Field(..., description="ID duy nhất của đánh giá")
    order_item_id: PositiveInt = Field(..., description="ID chi tiết đơn hàng (unique)")
    product_id: PositiveInt = Field(..., description="ID sản phẩm được đánh giá")
    user_id: UUID = Field(..., description="ID người dùng tạo đánh giá")
    images: list[HttpUrl] | None = Field(
        default=None,
        max_length=MAX_REVIEW_IMAGES,
        description="Danh sách URL ảnh đính kèm (tối đa 3 ảnh)",
    )
    status: ReviewStatus = Field(..., description="Trạng thái hiển thị (VISIBLE hoặc HIDDEN)")
    edit_count: int = Field(default=0, ge=0, description="Số lần đã chỉnh sửa (tối đa 1 lần)")
    created_at: datetime = Field(..., description="Thời điểm tạo đánh giá (ISO-8601)")

    model_config = ConfigDict(from_attributes=True)


class ReviewItemResponse(ReviewBase):
    """
    Schema đại diện cho từng đánh giá trong danh sách đánh giá của sản phẩm.
    Khi người gọi là ADMIN / STAFF, các trường quản trị (`user_id`, `order_id`,
    `order_item_id`, `status`) được điền đầy đủ để điều hướng tới chi tiết User / Đơn hàng.
    """

    review_id: PositiveInt = Field(..., description="ID duy nhất của đánh giá")
    reviewer_name: str = Field(..., description="Tên người đánh giá")
    reviewer_avatar: str | None = Field(
        default=None,
        description="URL ảnh đại diện của người đánh giá",
    )
    variant_name: str | None = Field(
        default=None,
        description="Tên phân loại sản phẩm đã mua lúc đặt hàng",
        examples=["Màu đen - Size L"],
    )
    images: list[HttpUrl] | None = Field(
        default=None,
        max_length=MAX_REVIEW_IMAGES,
        description="Danh sách URL ảnh đính kèm (tối đa 3 ảnh)",
    )
    created_at: datetime = Field(..., description="Thời điểm tạo đánh giá (ISO-8601)")

    # Quyền thao tác của chính chủ đánh giá (khi đã đăng nhập)
    is_owner: bool = Field(
        default=False,
        description="True nếu đánh giá thuộc về người dùng đang đăng nhập",
    )
    can_edit: bool = Field(
        default=False,
        description="True nếu người dùng là chủ sở hữu và chưa dùng hết lượt sửa (1 lần)",
    )

    # Thông tin mở rộng dành cho ADMIN / STAFF quản lý trực tiếp dưới sản phẩm
    user_id: UUID | None = Field(
        default=None,
        description="ID người đánh giá (chỉ trả về cho ADMIN / STAFF)",
    )
    order_id: str | None = Field(
        default=None,
        description="Mã đơn hàng liên kết (chỉ trả về cho ADMIN / STAFF)",
    )
    order_item_id: PositiveInt | None = Field(
        default=None,
        description="ID chi tiết đơn hàng (chỉ trả về cho ADMIN / STAFF)",
    )
    status: ReviewStatus | None = Field(
        default=None,
        description="Trạng thái hiển thị VISIBLE/HIDDEN (chỉ trả về cho ADMIN / STAFF)",
    )

    model_config = ConfigDict(from_attributes=True)


class RatingBreakdownItem(BaseModel):
    """Thống kê số lượng và tỷ lệ phần trăm cho từng mức sao (1–5)."""

    rating: int = Field(..., ge=1, le=5, description="Số sao (1 đến 5)")
    count: int = Field(..., ge=0, description="Số lượt đánh giá ở mức sao này")
    percentage: float = Field(..., ge=0, le=100, description="Tỷ lệ phần trăm (%)")


class ProductReviewListResponse(BaseModel):
    """Schema trả về danh sách đánh giá có lọc và phân trang của một sản phẩm."""

    product_id: PositiveInt = Field(..., description="ID sản phẩm")
    total_reviews: int = Field(
        ...,
        ge=0,
        description="Tổng số đánh giá VISIBLE của sản phẩm",
    )
    average_rating: float = Field(
        default=0.0,
        ge=0,
        le=5,
        description="Điểm đánh giá trung bình (trên các đánh giá VISIBLE)",
    )
    rating_breakdown: list[RatingBreakdownItem] = Field(
        default_factory=list,
        description="Phân bổ số lượng và tỷ lệ % theo từng mức sao (từ 5 đến 1)",
    )
    page: int = Field(default=1, ge=1, description="Trang hiện tại")
    page_size: int = Field(default=10, ge=1, le=100, description="Số bản ghi mỗi trang")
    total_elements: int = Field(
        ...,
        ge=0,
        description="Tổng số bản ghi khớp với bộ lọc hiện tại",
    )
    total_pages: int = Field(..., ge=0, description="Tổng số trang")
    items: list[ReviewItemResponse] = Field(
        default_factory=list,
        description="Danh sách đánh giá",
    )

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# 4. ORDER MANAGEMENT REVIEW SCHEMAS (Dùng trong Admin Order)
# ==============================================================================
class OrderItemReviewDetail(BaseModel):
    """Thông tin sản phẩm trong đơn hàng kèm đánh giá tương ứng (nếu có)."""

    order_item_id: PositiveInt = Field(..., description="ID chi tiết đơn hàng")
    product_id: PositiveInt = Field(..., description="ID sản phẩm")
    product_name: str | None = Field(default=None, description="Tên sản phẩm")
    quantity: int = Field(..., ge=1, description="Số lượng mua")
    price: Decimal = Field(..., description="Giá tại thời điểm đặt hàng")
    review: ReviewResponse | None = Field(
        default=None,
        description="Đánh giá của khách hàng cho dòng sản phẩm này (null nếu chưa đánh giá)",
    )

    model_config = ConfigDict(from_attributes=True)


class OrderReviewsResponse(BaseModel):
    """Danh sách đánh giá gắn với các sản phẩm trong một đơn hàng (Admin/Staff)."""

    order_id: str = Field(..., description="Mã đơn hàng")
    order_status: str = Field(..., description="Trạng thái đơn hàng hiện tại")
    user_id: UUID = Field(..., description="ID khách hàng đặt đơn")
    items: list[OrderItemReviewDetail] = Field(
        default_factory=list,
        description="Danh sách sản phẩm trong đơn và đánh giá tương ứng",
    )

    model_config = ConfigDict(from_attributes=True)


class MyOrderItemReview(BaseModel):
    order_item_id: PositiveInt
    order_id: str
    order_status: str
    product_id: PositiveInt
    product_name: str
    product_image: str | None = None
    quantity: int = Field(..., ge=1)
    unit_price: Decimal
    review: ReviewResponse | None = None


class MyOrderItemReviewsResponse(BaseModel):
    items: list[MyOrderItemReview]
    state: MyOrderItemReviewState
    page: int = Field(..., ge=1)
    page_size: int = Field(..., ge=1, le=100)
    total_elements: int = Field(..., ge=0)
    total_pages: int = Field(..., ge=1)
    pending_count: int = Field(..., ge=0)
    reviewed_count: int = Field(..., ge=0)
    my_review_count: int = Field(..., ge=0)


class ReviewEligibilityResponse(BaseModel):
    """Kiểm tra người dùng hiện tại có OrderItem đã hoàn thành nhưng chưa đánh giá cho sản phẩm hay không."""

    can_review: bool = Field(
        default=False,
        description="True nếu người dùng có ít nhất 1 đơn hàng hoàn thành chứa sản phẩm này và chưa đánh giá",
    )
    order_item_id: PositiveInt | None = Field(
        default=None,
        description="ID chi tiết đơn hàng (OrderDetail) hợp lệ đầu tiên để gửi đánh giá",
    )
