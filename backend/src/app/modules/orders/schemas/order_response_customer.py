from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl

from src.app.core.pagination import PaginatedResponse
from src.app.modules.orders.enums.order_enums import (
    CancelledByType,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)


class CancellationReasonOption(BaseModel):
    """Một lý do hủy có thể chọn trong giao diện."""

    value: str = Field(..., description="Mã lý do gửi lại trong reason_code")
    label: str = Field(..., description="Nhãn tiếng Việt hiển thị trên giao diện")
    requires_custom_reason: bool = Field(
        default=False,
        description="Có bắt buộc nhập custom_reason khi chọn lý do này hay không",
    )

class CancellationReasonCatalogResponse(BaseModel):
    """Danh sách lý do hủy theo đúng nhóm người dùng của endpoint."""

    items: list[CancellationReasonOption]

class OrderCreateResponse(BaseModel):
    """Response — 201 Created cho POST /api/v1/orders."""

    order_id: str = Field(..., description="Mã định danh đơn hàng vừa tạo")
    payment_method: str = Field(..., description="Phương thức thanh toán đã chọn")
    total: Decimal = Field(
        ..., ge=0, description="Tổng tiền đơn hàng do Server tính toán chính thức"
    )
    status: OrderStatus = Field(
        default=OrderStatus.PENDING,
        description="Trạng thái ban đầu của đơn hàng (Mặc định: PENDING)",
    )

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "order_id": "OD261013050123AB12CD",
                "payment_method": "COD",
                "total": "530000.00",
                "status": "PENDING",
            }
        },
    )

class OrderItemSummaryResponse(BaseModel):
    """Chi tiết sản phẩm hiển thị trên card đơn hàng."""

    product_id: int = Field(..., description="ID của sản phẩm")
    product_name: str = Field(..., description="Tên hiển thị của sản phẩm")
    product_image: HttpUrl | None = Field(
        default=None, description="URL hình ảnh đại diện sản phẩm (Nullable)"
    )
    original_price: Decimal | None = Field(
        default=None,
        description="Giá gốc (giá niêm yết cũ) hiển thị gạch ngang trên giao diện",
    )
    price: Decimal = Field(
        ...,
        ge=0,
        description="Đơn giá sản phẩm tại thời điểm mua (snapshot)",
    )
    quantity: int = Field(
        ..., ge=1, description="Số lượng mua của sản phẩm (ví dụ: × 1, × 2)"
    )
    total_price: Decimal = Field(
        ..., ge=0, description="Thành tiền của từng sản phẩm (price × quantity)"
    )

    model_config = ConfigDict(from_attributes=True)

class OrderSummaryResponse(BaseModel):
    """Thông tin tóm tắt đơn hàng hiển thị trong danh sách lịch sử."""

    order_id: str = Field(..., description="Mã định danh đơn hàng (Ví dụ: OD261013...)")
    status: OrderStatus = Field(
        ...,
        description="Trạng thái hiện tại của đơn hàng (Ví dụ: PENDING - Chờ xác nhận)",
    )
    payment_method: PaymentMethod = Field(
        ..., description="Phương thức thanh toán đã chọn"
    )
    payment_status: PaymentStatus = Field(
        ..., description="Trạng thái thanh toán của đơn hàng"
    )
    total_amount: Decimal = Field(
        ..., ge=0, description="Tổng tiền thanh toán toàn bộ đơn hàng"
    )
    total_items: int = Field(
        ..., ge=1, description="Tổng số lượng sản phẩm tính trong đơn"
    )
    created_at: datetime = Field(..., description="Thời gian tạo đơn hàng")
    cancel_reason: str | None = Field(
        default=None,
        description="Lý do hủy đơn hàng (nếu trạng thái là CANCELLED)",
    )
    cancelled_by_type: CancelledByType | str | None = Field(
        default=None,
        description="Loại người hủy: CUSTOMER, SHOP_OWNER, SYSTEM, ADMIN",
    )
    cancelled_at: datetime | None = Field(
        default=None,
        description="Thời điểm thực hiện hủy đơn (UTC)",
    )
    items: list[OrderItemSummaryResponse] = Field(
        ...,
        description="Danh sách chi tiết sản phẩm hiển thị trực tiếp trên giao diện card đơn hàng",
    )

    model_config = ConfigDict(from_attributes=True)

class OrderListResponse(PaginatedResponse[OrderSummaryResponse]):
    """Danh sách đơn hàng phân trang kèm số lượng theo từng trạng thái."""

    status_counts: dict[str, int] = Field(default_factory=dict)
