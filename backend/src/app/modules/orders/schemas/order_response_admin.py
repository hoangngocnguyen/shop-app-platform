from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from src.app.modules.orders.enums.order_enums import (
    CancelledByType,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.schemas.order_response_customer import (
    OrderItemSummaryResponse,
)
from src.app.modules.orders.schemas.order_response_detail import OrderDetailResponse


class OrderActionResponse(BaseModel):
    """Response — 200 OK cho thao tác cập nhật đơn hàng."""

    order_id: str = Field(..., description="ID đơn hàng")
    status: OrderStatus = Field(..., description="Trạng thái đơn hàng sau khi cập nhật")
    message: str = Field(..., description="Thông báo kết quả xử lý")
    cancel_reason: str | None = Field(
        default=None,
        description="Lý do hủy đơn hàng được ghi nhận",
    )
    cancelled_by_type: str | None = Field(
        default=None,
        description="Đối tượng hủy đơn: CUSTOMER, SHOP_OWNER, SYSTEM, ADMIN",
    )
    cancelled_at: datetime | None = Field(
        default=None,
        description="Thời điểm hủy đơn",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "order_id": "OD261013050123AB12CD",
                "status": "CANCELLED",
                "message": "Hủy đơn hàng thành công và hệ thống đã tự động hoàn trả tồn kho tương ứng.",
                "cancel_reason": "[CHANGE_OF_MIND] Đổi ý / Không còn nhu cầu mua nữa.",
                "cancelled_by_type": "CUSTOMER",
                "cancelled_at": "2026-10-13T06:15:00Z",
            }
        }
    )

class OrderStatusCountDTO(BaseModel):
    """Thống kê số lượng đơn hàng theo từng trạng thái phục vụ hiển thị Tab Admin."""

    status: str = Field(
        ..., description="Mã trạng thái đơn hàng (hoặc 'ALL' cho tất cả)"
    )
    label: str = Field(..., description="Nhãn tiếng Việt của trạng thái")
    label_vi: str | None = Field(
        default=None, description="Nhãn tiếng Việt của trạng thái"
    )
    count: int = Field(
        default=0, ge=0, description="Số lượng đơn hàng thuộc trạng thái này"
    )

    model_config = ConfigDict(from_attributes=True)

class AdminOrderSummaryResponse(BaseModel):
    """Thông tin tóm tắt đơn hàng dành cho Admin."""

    order_id: str = Field(..., description="Mã định danh đơn hàng")
    user_id: UUID = Field(..., description="ID người mua hàng")
    customer_name: str | None = Field(
        default=None, description="Tên tài khoản người mua"
    )
    customer_email: str | None = Field(default=None, description="Email người mua")
    shipper_id: UUID | None = Field(default=None, description="ID tài khoản shipper")
    shipper_name: str | None = Field(default=None, description="Tên shipper phụ trách")
    shipping_recipient_name: str = Field(..., description="Tên người nhận hàng")
    shipping_phone: str = Field(..., description="Số điện thoại người nhận")
    shipping_province_name: str = Field(..., description="Tỉnh/Thành phố nhận hàng")
    status: OrderStatus = Field(..., description="Trạng thái hiện tại của đơn hàng")
    payment_method: PaymentMethod = Field(..., description="Phương thức thanh toán")
    payment_status: PaymentStatus = Field(..., description="Trạng thái thanh toán")
    payment_date: datetime | None = Field(
        default=None, description="Thời điểm thanh toán thành công"
    )
    total: Decimal | None = Field(default=None, ge=0, description="Tổng tiền đơn hàng")
    total_amount: Decimal = Field(..., ge=0, description="Tổng tiền đơn hàng")
    total_items: int = Field(..., ge=1, description="Tổng số lượng sản phẩm")
    order_date: datetime | None = Field(
        default=None, description="Thời gian tạo đơn hàng"
    )
    created_at: datetime = Field(..., description="Thời gian tạo đơn hàng")
    delivered_at: datetime | None = Field(
        default=None, description="Thời gian giao hàng thành công"
    )
    shipping_at: datetime | None = Field(
        default=None, description="Thời điểm shipper nhận đơn đi giao"
    )
    cancel_reason: str | None = Field(default=None, description="Lý do hủy đơn nếu có")
    cancelled_by_type: CancelledByType | str | None = Field(
        default=None,
        description="Loại người hủy nếu có",
    )
    items: list[OrderItemSummaryResponse] = Field(
        default_factory=list,
        description="Danh sách chi tiết sản phẩm hiển thị trên card/dòng đơn hàng",
    )

    model_config = ConfigDict(from_attributes=True)


class AdminOrderDetailResponse(OrderDetailResponse):
    shipper_id: UUID | None = Field(default=None, description="ID tài khoản shipper")
    shipper_name: str | None = Field(default=None, description="Tên shipper phụ trách")
    shipping_at: datetime | None = Field(
        default=None, description="Thời điểm shipper nhận đơn đi giao"
    )


class BulkOrderActionResultItem(BaseModel):
    """Kết quả cập nhật của từng đơn hàng trong thao tác hàng loạt."""

    order_id: str = Field(..., description="Mã đơn hàng")
    success: bool = Field(..., description="Thành công hay thất bại")
    previous_status: OrderStatus | str | None = Field(
        default=None, description="Trạng thái trước khi cập nhật"
    )
    current_status: OrderStatus | str | None = Field(
        default=None, description="Trạng thái sau khi cập nhật"
    )
    message: str = Field(..., description="Thông báo chi tiết kết quả xử lý đơn này")

class BulkOrderActionResponse(BaseModel):
    """Response cho thao tác cập nhật trạng thái đơn hàng hàng loạt."""

    total_requested: int = Field(..., description="Tổng số đơn hàng yêu cầu xử lý")
    success_count: int = Field(..., description="Số lượng đơn hàng xử lý thành công")
    failure_count: int = Field(..., description="Số lượng đơn hàng xử lý thất bại")
    results: list[BulkOrderActionResultItem] = Field(
        default_factory=list,
        description="Chi tiết kết quả từng đơn hàng",
    )
