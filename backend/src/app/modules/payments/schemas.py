from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from src.app.modules.orders.enums.order_enums import PaymentMethod


class CreatePaymentRequest(BaseModel):
    """Payload khởi tạo thanh toán từ client (chỉ nhận order_id)."""

    order_id: str = Field(
        ...,
        min_length=1,
        description="Mã đơn hàng cần thanh toán",
        examples=["OD123456"],
    )


class SepayQrData(BaseModel):
    """Thông tin mã VietQR động của SePay trả về cho Frontend."""

    qr_url: str = Field(..., description="URL ảnh VietQR động từ qr.sepay.vn")
    bank_code: str = Field(..., description="Mã ngân hàng thụ hưởng")
    account_number: str = Field(..., description="Số tài khoản thụ hưởng")
    account_name: str = Field(..., description="Tên chủ tài khoản thụ hưởng")
    transfer_content: str = Field(..., description="Nội dung chuyển khoản gắn mã đơn hàng")
    amount: Decimal = Field(..., description="Số tiền cần chuyển khoản")
    expires_at: datetime = Field(..., description="Thời điểm hết hạn phiên QR (UTC ISO-8601)")


class CreatePaymentResponse(BaseModel):
    """Dữ liệu phản hồi sau khi khởi tạo thanh toán."""

    order_id: str = Field(..., description="Mã đơn hàng")
    payment_method: PaymentMethod = Field(
        ..., description="Phương thức thanh toán áp dụng của đơn"
    )
    amount: Decimal = Field(..., description="Tổng giá trị đơn hàng cần thanh toán")
    payment_url: str | None = Field(
        default=None, description="URL cổng thanh toán (đối với VNPAY)"
    )
    payment_expires_at: datetime | None = Field(
        default=None, description="Thời điểm hết hạn thanh toán do server cấp (UTC ISO-8601)"
    )
    qr_data: SepayQrData | None = Field(
        default=None, description="Thông tin VietQR động (đối với BANK_TRANSFER / SePay)"
    )
    message: str = Field(..., description="Thông báo trạng thái khởi tạo")
