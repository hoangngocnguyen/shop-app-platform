from decimal import Decimal

from pydantic import BaseModel, Field


class SepayWebhookPayload(BaseModel):
    """Payload chuẩn từ SePay Webhook gửi về khi có biến động số dư."""

    id: int = Field(..., description="ID giao dịch duy nhất trên hệ thống SePay")
    gateway: str = Field(..., description="Tên ngân hàng (Ví dụ: Vietcombank, MBBank)")
    transactionDate: str = Field(..., description="Thời gian xảy ra giao dịch phía ngân hàng")
    accountNumber: str = Field(..., description="Số tài khoản ngân hàng nhận tiền")
    subAccount: str | None = Field(default=None, description="Tài khoản phụ / VA (nếu có)")
    code: str | None = Field(default=None, description="Mã thanh toán SePay tự động tách được")
    content: str = Field(default="", description="Nội dung chuyển khoản gốc")
    transferType: str = Field(..., description="Loại giao dịch: 'in' (tiền vào) hoặc 'out' (tiền ra)")
    description: str | None = Field(default=None, description="Mô tả chi tiết giao dịch")
    transferAmount: Decimal = Field(..., description="Số tiền giao dịch (VND)")
    accumulated: Decimal | None = Field(default=None, description="Số dư lũy kế sau giao dịch")
    referenceCode: str | None = Field(default=None, description="Mã tham chiếu ngân hàng (FT...)")
