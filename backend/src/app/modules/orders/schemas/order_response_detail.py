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
from src.app.modules.orders.schemas.checkout_schema import CheckoutItemResponse


class OrderLogResponse(BaseModel):
    """Nhật ký trạng thái và mốc sự kiện đơn hàng."""

    status: OrderStatus | str = Field(
        ..., description="Trạng thái tại thời điểm ghi log"
    )
    note: str | None = Field(
        default=None, description="Mô tả chi tiết hành động / diễn biến"
    )
    timestamp: datetime = Field(..., description="Thời điểm ghi nhận sự kiện")

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "status": "PENDING",
                "note": "Đơn hàng đã được tạo thành công",
                "timestamp": "2026-10-13T05:00:00Z",
            }
        },
    )

class OrderDetailResponse(BaseModel):
    """Response — 200 OK cho GET /api/v1/orders/{order_id}."""

    order_id: str = Field(..., description="Mã định danh đơn hàng")
    user_id: UUID = Field(..., description="UUID định danh người mua hàng")
    payment_method: PaymentMethod = Field(..., description="Phương thức thanh toán")
    payment_status: PaymentStatus = Field(
        default=PaymentStatus.PENDING, description="Trạng thái thanh toán"
    )
    status: OrderStatus = Field(..., description="Trạng thái hiện tại của đơn hàng")
    address_id: int | None = Field(default=None, description="ID địa chỉ gốc")
    shipping_recipient_name: str = Field(..., description="Tên người nhận")
    shipping_phone: str = Field(..., description="Số điện thoại người nhận")
    shipping_province_name: str = Field(..., description="Tỉnh/Thành phố")
    shipping_ward_name: str = Field(..., description="Phường/Xã")
    shipping_address_line: str = Field(..., description="Địa chỉ chi tiết")
    note: str | None = Field(default=None, description="Ghi chú đơn hàng")
    order_details: list[CheckoutItemResponse] = Field(
        ..., description="Danh sách sản phẩm trong đơn hàng"
    )
    order_logs: list[OrderLogResponse] = Field(
        default_factory=list, description="Nhật ký trạng thái đơn hàng"
    )
    subtotal: Decimal = Field(..., ge=0, description="Tổng tiền hàng")
    shipping_fee: Decimal = Field(
        default=Decimal("0.00"), ge=0, description="Phí vận chuyển"
    )
    total_amount: Decimal = Field(..., ge=0, description="Tổng giá trị thanh toán")
    created_at: datetime = Field(..., description="Thời điểm đặt hàng")
    estimated_delivery_date: datetime | None = None
    delivered_at: datetime | None = Field(
        default=None,
        description="Thời điểm giao hàng thành công",
    )
    cancel_reason: str | None = Field(
        default=None,
        description="Lý do hủy đơn hàng (nếu đơn hàng đã bị hủy)",
    )
    cancelled_by_type: CancelledByType | str | None = Field(
        default=None,
        description="Loại người thực hiện hủy: CUSTOMER, SHOP_OWNER, SYSTEM, ADMIN",
    )
    cancelled_by_id: UUID | None = Field(
        default=None,
        description="ID của tài khoản thực hiện hủy (NULL nếu do SYSTEM)",
    )
    cancelled_at: datetime | None = Field(
        default=None,
        description="Thời điểm thực hiện hủy đơn (UTC)",
    )

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "order_id": "OD261013050123AB12CD",
                "user_id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                "payment_method": "COD",
                "payment_status": "PENDING",
                "status": "CANCELLED",
                "address_id": 15,
                "shipping_recipient_name": "Nguyễn Văn A",
                "shipping_phone": "0987654321",
                "shipping_province_name": "Thành phố Hồ Chí Minh",
                "shipping_ward_name": "Phường Bến Nghé",
                "shipping_address_line": "123 Đường Lê Lợi",
                "note": "Giao hàng trong giờ hành chính",
                "cancel_reason": "[CHANGE_OF_MIND] Đổi ý / Không còn nhu cầu mua nữa.",
                "cancelled_by_type": "CUSTOMER",
                "cancelled_by_id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                "cancelled_at": "2026-10-13T06:15:00Z",
                "subtotal": "500000.00",
                "shipping_fee": "30000.00",
                "total_amount": "530000.00",
                "created_at": "2026-10-13T05:00:00Z",
            }
        },
    )
