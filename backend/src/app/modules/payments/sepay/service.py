import hmac
import logging
import re
import urllib.parse
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from src.app.core.config import settings
from src.app.core.exceptions import AppException
from src.app.modules.orders.enums.order_enums import OrderStatus, PaymentMethod, PaymentStatus
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.payments.schemas import CreatePaymentResponse, SepayQrData
from src.app.modules.payments.sepay.schemas import SepayWebhookPayload

logger = logging.getLogger(__name__)

SEPAY_QR_BASE_URL = "https://qr.sepay.vn/img"
ORDER_CODE_PATTERN = re.compile(r"\b(OD[A-Z0-9_-]+)\b", re.IGNORECASE)


class SepayService:
    """Service xử lý tạo mã VietQR động và tiếp nhận Webhook tự động từ SePay."""

    def __init__(self, db: Session | None = None) -> None:
        self.db = db
        self.order_repo = OrderRepository(db) if db is not None else None

    @staticmethod
    def verify_api_key(authorization_header: str | None) -> bool:
        """
        Xác thực header `Authorization: Apikey <SEPAY_API_KEY>` theo tài liệu SePay.
        Sử dụng `hmac.compare_digest` để chống timing attack.
        """
        configured_key = settings.SEPAY_API_KEY.strip()
        if not configured_key or not authorization_header:
            return False

        prefix = "Apikey "
        if not authorization_header.startswith(prefix):
            return False

        provided_key = authorization_header[len(prefix) :].strip()
        return hmac.compare_digest(provided_key, configured_key)

    @staticmethod
    def build_transfer_content(order_id: str) -> str:
        """Tạo nội dung chuyển khoản kèm tiền tố bắt buộc của SePay (VD: `SEVQR OD...` cho VietinBank)."""
        prefix = settings.SEPAY_TRANSFER_PREFIX.strip()
        return f"{prefix} {order_id}" if prefix else order_id

    @staticmethod
    def build_qr_url(order_id: str, amount: Decimal) -> str:
        """Tạo URL ảnh VietQR động theo chuẩn `qr.sepay.vn/img`."""
        transfer_content = SepayService.build_transfer_content(order_id)
        query = urllib.parse.urlencode(
            {
                "acc": settings.SEPAY_ACCOUNT_NUMBER.strip(),
                "bank": settings.SEPAY_BANK_CODE.strip(),
                "amount": str(int(amount)),
                "des": transfer_content,
                "template": settings.SEPAY_QR_TEMPLATE.strip() or "compact",
            }
        )
        return f"{SEPAY_QR_BASE_URL}?{query}"

    def create_payment(self, order: Any) -> CreatePaymentResponse:
        """Khởi tạo thông tin thanh toán VietQR (SePay) cho đơn hàng."""
        bank_code = settings.SEPAY_BANK_CODE.strip()
        account_number = settings.SEPAY_ACCOUNT_NUMBER.strip()
        account_name = settings.SEPAY_ACCOUNT_NAME.strip()

        if not bank_code or not account_number:
            raise AppException(
                message="Cổng thanh toán SePay VietQR chưa được cấu hình thông tin tài khoản ngân hàng.",
                status_code=503,
                error_code="SEPAY_NOT_CONFIGURED",
            )

        now = datetime.now(UTC)
        session_expires_at = now + timedelta(minutes=max(1, settings.SEPAY_QR_EXPIRE_MINUTES))
        if isinstance(getattr(order, "order_date", None), datetime):
            order_date = order.order_date
            if order_date.tzinfo is None:
                order_date = order_date.replace(tzinfo=UTC)
            order_deadline = order_date + timedelta(hours=24)
            expires_at = min(session_expires_at, order_deadline)
        else:
            expires_at = session_expires_at

        transfer_content = self.build_transfer_content(order.order_id)
        qr_url = self.build_qr_url(order_id=order.order_id, amount=order.total)
        return CreatePaymentResponse(
            order_id=order.order_id,
            payment_method=PaymentMethod.BANK_TRANSFER,
            amount=order.total,
            payment_url=None,
            payment_expires_at=expires_at,
            qr_data=SepayQrData(
                qr_url=qr_url,
                bank_code=bank_code,
                account_number=account_number,
                account_name=account_name,
                transfer_content=transfer_content,
                amount=order.total,
                expires_at=expires_at,
            ),
            message="Khởi tạo mã thanh toán SePay VietQR thành công",
        )

    @staticmethod
    def extract_order_id(payload: SepayWebhookPayload) -> str | None:
        """Trích xuất mã đơn hàng từ trường `code` hoặc nội dung chuyển khoản `content`."""
        if payload.code and payload.code.strip():
            return payload.code.strip().upper()

        match = ORDER_CODE_PATTERN.search(payload.content or "")
        if match:
            return match.group(1).upper()
        return None

    def handle_webhook(self, payload: SepayWebhookPayload) -> dict[str, bool]:
        """
        Xử lý Webhook từ SePay:
        - Chỉ xử lý giao dịch tiền vào (`transferType == 'in'`) và đúng số tài khoản (nếu đã cấu hình).
        - Khóa bản ghi đơn hàng (for_update=True), đảm bảo idempotent và rollback khi lỗi.
        - Trả về `{"success": True}` theo đúng contract SePay yêu cầu.
        """
        if payload.transferType.lower() != "in":
            logger.info("Bỏ qua SePay webhook id=%s vì transferType=%s", payload.id, payload.transferType)
            return {"success": True}

        configured_account = settings.SEPAY_ACCOUNT_NUMBER.strip()
        if configured_account and payload.accountNumber.strip() != configured_account:
            logger.warning(
                "SePay webhook id=%s: số tài khoản không khớp (%s != %s)",
                payload.id,
                payload.accountNumber,
                configured_account,
            )
            return {"success": True}

        if not self.order_repo:
            raise AppException(
                message="Database session chưa được khởi tạo cho SepayService",
                status_code=500,
                error_code="DB_NOT_INITIALIZED",
            )

        order_id = self.extract_order_id(payload)
        if not order_id:
            logger.info("SePay webhook id=%s không chứa mã đơn hàng: content=%r", payload.id, payload.content)
            return {"success": True}

        try:
            order = self.order_repo.get_order_by_id(order_id, for_update=True)
            if not order:
                logger.warning("SePay webhook id=%s: không tìm thấy đơn hàng %s", payload.id, order_id)
                return {"success": True}

            if order.payment_status == PaymentStatus.PAID.value:
                logger.info("SePay webhook id=%s: đơn hàng %s đã PAID trước đó (idempotent)", payload.id, order_id)
                return {"success": True}

            if order.status == OrderStatus.CANCELLED.value:
                logger.warning(
                    "SePay webhook id=%s: nhận %s VND cho đơn hàng %s đã CANCELLED",
                    payload.id,
                    payload.transferAmount,
                    order_id,
                )
                self.order_repo.add_order_log(
                    order_id=order.order_id,
                    status=order.status,
                    description=(
                        f"Nhận chuyển khoản SePay ({int(payload.transferAmount):,}đ) "
                        "khi đơn hàng đã hủy — cần kiểm tra hoàn tiền"
                    ),
                    user_id=order.user_id,
                    extra_data={
                        "gateway": "SEPAY",
                        "sepay_id": payload.id,
                        "reference_code": payload.referenceCode,
                        "transfer_amount": str(payload.transferAmount),
                        "payment_status": order.payment_status,
                    },
                )
                if self.db:
                    self.db.commit()
                return {"success": True}

            if payload.transferAmount < order.total:
                logger.warning(
                    "SePay webhook id=%s: đơn %s chuyển thiếu tiền (%s < %s)",
                    payload.id,
                    order_id,
                    payload.transferAmount,
                    order.total,
                )
                self.order_repo.add_order_log(
                    order_id=order.order_id,
                    status=order.status,
                    description=(
                        f"Nhận chuyển khoản SePay chưa đủ số tiền "
                        f"({int(payload.transferAmount):,}đ / {int(order.total):,}đ)"
                    ),
                    user_id=order.user_id,
                    extra_data={
                        "gateway": "SEPAY",
                        "sepay_id": payload.id,
                        "reference_code": payload.referenceCode,
                        "transfer_amount": str(payload.transferAmount),
                        "expected_amount": str(order.total),
                        "payment_status": order.payment_status,
                    },
                )
                if self.db:
                    self.db.commit()
                return {"success": True}

            order.payment_status = PaymentStatus.PAID.value
            order.payment_date = datetime.now(UTC)
            self.order_repo.add_order_log(
                order_id=order.order_id,
                status=order.status,
                description=f"Thanh toán thành công qua SePay VietQR (Mã GD: {payload.referenceCode or payload.id})",
                user_id=order.user_id,
                extra_data={
                    "gateway": "SEPAY",
                    "sepay_id": payload.id,
                    "bank_gateway": payload.gateway,
                    "reference_code": payload.referenceCode,
                    "transfer_amount": str(payload.transferAmount),
                    "payment_status": PaymentStatus.PAID.value,
                },
            )
            if self.db:
                self.db.commit()

            logger.info(
                "SePay webhook id=%s: xác nhận PAID thành công cho đơn %s (%s VND)",
                payload.id,
                order_id,
                payload.transferAmount,
            )
            return {"success": True}
        except Exception:
            if self.db:
                self.db.rollback()
            logger.exception("Lỗi xử lý SePay webhook id=%s cho đơn %s", payload.id, order_id)
            raise
