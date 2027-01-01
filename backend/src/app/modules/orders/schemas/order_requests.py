from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.app.modules.orders.enums.order_enums import (
    AdminCancelReason,
    CheckoutType,
    CustomerCancelReason,
    PaymentMethod,
    SystemCancelReason,
)


class CancelOrderRequest(BaseModel):
    """Request Body cho khách hàng hủy đơn."""

    reason_code: CustomerCancelReason = Field(
        ...,
        description="Mã lý do hủy chuẩn từ catalog: CHANGE_OF_MIND, CHANGE_SHIPPING_ADDRESS, FOUND_BETTER_PRICE, CHANGE_PAYMENT_METHOD, OTHER",
    )
    custom_reason: str | None = Field(
        default=None,
        max_length=500,
        description="Nội dung giải thích chi tiết (Bắt buộc nếu chọn OTHER)",
    )

    @model_validator(mode="after")
    def validate_other_reason(self) -> "CancelOrderRequest":
        if self.reason_code == CustomerCancelReason.OTHER:
            custom_reason = (
                self.custom_reason.strip() if self.custom_reason is not None else ""
            )
            if not custom_reason:
                raise ValueError("custom_reason là bắt buộc khi chọn lý do OTHER.")
        return self

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "reason_code": "CHANGE_OF_MIND",
                "custom_reason": None,
            }
        }
    )


class AdminCancelOrderRequest(BaseModel):
    """Request Body dành cho admin / shop hủy đơn."""

    reason_code: AdminCancelReason = Field(
        ...,
        description="Mã lý do hủy dành cho Admin: OUT_OF_STOCK, WRONG_PRICE_OR_INFO, CUSTOMER_REQUESTED, SUSPICIOUS_ORDER, OTHER",
    )
    custom_reason: str | None = Field(
        default=None,
        max_length=500,
        description="Ghi chú chi tiết từ nhân viên quản trị",
    )

    @model_validator(mode="after")
    def validate_other_reason(self) -> "AdminCancelOrderRequest":
        if self.reason_code == AdminCancelReason.OTHER:
            custom_reason = (
                self.custom_reason.strip() if self.custom_reason is not None else ""
            )
            if not custom_reason:
                raise ValueError("custom_reason là bắt buộc khi chọn lý do OTHER.")
        return self

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "reason_code": "OUT_OF_STOCK",
                "custom_reason": "Kho tạm thời hết size L của sản phẩm Áo Thun Cotton.",
            }
        }
    )


class ReassignOrderRequest(BaseModel):
    """Yêu cầu chuyển đơn sang shipper khác trong trường hợp ngoại lệ."""

    shipper_id: UUID | None = Field(default=None, description="ID tài khoản shipper nhận đơn; null để gỡ")
    reason: str = Field(..., min_length=3, max_length=500, description="Lý do chuyển đơn")


class SystemCancelOrderRequest(BaseModel):
    """Request Body dành cho hệ thống tự động hủy đơn."""

    reason_code: SystemCancelReason = Field(
        ...,
        description="Mã lý do hủy của hệ thống: PAYMENT_TIMEOUT, CONFIRMATION_TIMEOUT",
    )
    note: str | None = Field(
        default=None,
        description="Mô tả bổ sung nếu có",
    )


class OrderItemPreviewRequest(BaseModel):
    """Chi tiết sản phẩm kèm đơn giá snapshot từ bước preview."""

    product_id: int = Field(..., ge=1, description="ID sản phẩm")
    quantity: int = Field(..., ge=1, description="Số lượng mua, tối thiểu 1")
    price: Decimal = Field(
        ...,
        ge=0,
        description="Đơn giá trong snapshot checkout (dùng để đối chiếu thay đổi giá)",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "product_id": 101,
                "quantity": 2,
                "price": "250000.00",
            }
        }
    )


class CreateOrderRequest(BaseModel):
    """Request Body cho POST /api/v1/orders."""

    items: list[OrderItemPreviewRequest] = Field(
        ...,
        min_length=1,
        description="Danh sách sản phẩm và snapshot giá từ bước preview",
    )
    checkout_type: CheckoutType = Field(
        default=CheckoutType.BUY_NOW,
        description="Nguồn checkout. Mặc định BUY_NOW để tương thích client cũ.",
    )
    cart_item_ids: list[int] | None = Field(
        default=None,
        description="ID dòng cart đã được checkout preview trả về; bắt buộc với CART.",
    )
    expected_subtotal: Decimal = Field(
        ...,
        ge=0,
        description="Tổng tiền hàng mà Client nhận được ở bước preview",
    )
    address_id: int = Field(
        ...,
        ge=1,
        description="ID địa chỉ giao hàng thuộc người dùng hiện tại",
    )
    payment_method: PaymentMethod = Field(
        ...,
        description="Phương thức thanh toán: BANK_TRANSFER, VNPAY, COD",
    )
    note: str | None = Field(
        default=None,
        max_length=500,
        description="Ghi chú đơn hàng, tối đa 500 ký tự",
    )

    @model_validator(mode="after")
    def validate_cart_checkout(self) -> "CreateOrderRequest":
        if self.checkout_type == CheckoutType.CART:
            if not self.cart_item_ids:
                raise ValueError(
                    "cart_item_ids bắt buộc và không được rỗng khi checkout_type là CART."
                )
            if any(item_id <= 0 for item_id in self.cart_item_ids):
                raise ValueError("Tất cả cart_item_ids phải là số nguyên dương.")
            if len(set(self.cart_item_ids)) != len(self.cart_item_ids):
                raise ValueError("cart_item_ids không được chứa ID trùng lặp.")
        elif self.cart_item_ids:
            raise ValueError("cart_item_ids chỉ được gửi khi checkout_type là CART.")
        return self

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "items": [{"product_id": 101, "quantity": 2, "price": "250000.00"}],
                "expected_subtotal": "500000.00",
                "address_id": 15,
                "payment_method": "COD",
                "note": "Giao hàng trong giờ hành chính, gọi trước 15 phút",
            }
        }
    )


class BulkOrderActionRequest(BaseModel):
    """Request Body dành cho Admin cập nhật trạng thái một hoặc nhiều đơn hàng."""

    order_ids: list[str] = Field(
        ...,
        min_length=1,
        description="Danh sách mã đơn hàng cần cập nhật trạng thái (chấp nhận 1 hoặc nhiều ID)",
    )
    note: str | None = Field(
        default=None,
        max_length=500,
        description="Ghi chú tùy chọn của quản trị viên khi chuyển trạng thái",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "order_ids": ["OD261013050123AB12CD", "OD261013050124EF34GH"],
                "note": "Xác nhận và chuẩn bị đóng gói hàng loạt",
            }
        }
    )
