import hashlib
import hmac
import random
import time
import urllib.parse
from collections.abc import Mapping
from datetime import datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from src.app.core.config import settings
from src.app.modules.orders.enums.order_enums import PaymentMethod
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.payments.vnpay.callbacks import VNPayCallbacksMixin
from src.app.modules.payments.schemas import CreatePaymentResponse


def get_vnpay_dates() -> tuple[str, str]:
    """Tạo thời gian tạo và hết hạn theo múi giờ Việt Nam."""
    tz = ZoneInfo("Asia/Ho_Chi_Minh")
    now = datetime.now(tz)
    return (
        now.strftime("%Y%m%d%H%M%S"),
        (now + timedelta(minutes=15)).strftime("%Y%m%d%H%M%S"),
    )


class VNPayService(VNPayCallbacksMixin):
    """Service xử lý toàn bộ logic kỹ thuật và nghiệp vụ giao dịch cổng thanh toán VNPAY."""

    def __init__(
        self,
        secret_key: str | None = None,
        db: Session | None = None,
    ) -> None:
        self.secret_key = secret_key or settings.VNP_HASH_SECRET
        self.db = db
        self.order_repo = OrderRepository(db) if db else None

    @staticmethod
    def _normalize_params(params: Mapping[str, str]) -> dict[str, str]:
        return {
            str(key): str(value) for key, value in params.items() if value is not None
        }

    def _calculate_secure_hash(self, params: Mapping[str, str]) -> str:
        query_string = urllib.parse.urlencode(
            sorted(self._normalize_params(params).items()),
            quote_via=urllib.parse.quote_plus,
        )
        return hmac.new(
            self.secret_key.encode("utf-8"),
            query_string.encode("utf-8"),
            hashlib.sha512,
        ).hexdigest()

    def create_payment_payload(
        self,
        amount: int,
        order_info: str,
        txn_ref: str | None = None,
        ip_addr: str = "127.0.0.1",
    ) -> dict[str, str]:
        create_date, expire_date = get_vnpay_dates()
        payload = {
            "vnp_Version": "2.1.0",
            "vnp_Command": "pay",
            "vnp_Amount": str(amount * 100),
            "vnp_CurrCode": "VND",
            "vnp_TxnRef": txn_ref or f"OD{random.randint(100000, 999999)}",
            "vnp_OrderInfo": order_info,
            "vnp_OrderType": "other",
            "vnp_Locale": "vn",
            "vnp_IpAddr": ip_addr,
            "vnp_CreateDate": create_date,
            "vnp_ExpireDate": expire_date,
        }
        return payload

    def create_payment_url(self, vnpay_url: str, params: Mapping[str, str]) -> str:
        normalized_params = self._normalize_params(params)
        query_string = urllib.parse.urlencode(
            sorted(normalized_params.items()),
            quote_via=urllib.parse.quote_plus,
        )
        secure_hash = self._calculate_secure_hash(normalized_params)
        return f"{vnpay_url}?{query_string}&vnp_SecureHash={secure_hash}"

    def validate_response(self, response_params: Mapping[str, str]) -> bool:
        params = dict(response_params)
        vnp_secure_hash = params.pop("vnp_SecureHash", None)
        params.pop("vnp_SecureHashType", None)

        return vnp_secure_hash == self._calculate_secure_hash(params)

    # =========================================================================
    # 2. BUSINESS WORKFLOWS (INITIATE, IPN, RETURN)
    # =========================================================================

    def create_payment(
        self,
        order: Any,
        client_ip: str = "127.0.0.1",
    ) -> CreatePaymentResponse:
        """Tạo URL chuyển hướng thanh toán VNPAY cho đơn hàng."""
        txn_ref = f"{order.order_id}_{int(time.time())}"
        order_info = f"Thanh toan don hang {order.order_id}"

        payload = self.create_payment_payload(
            amount=int(order.total),
            order_info=order_info,
            txn_ref=txn_ref,
            ip_addr=client_ip,
        )
        payload["vnp_TmnCode"] = settings.VNP_TMN_CODE
        payload["vnp_ReturnUrl"] = settings.VNP_RETURN_URL

        payment_url = self.create_payment_url(settings.VNP_URL, payload)

        if settings.VNP_IPN_URL:
            ipn_url = urllib.parse.quote_plus(settings.VNP_IPN_URL)
            payment_url = f"{payment_url}&vnp_IpnUrl={ipn_url}"

        return CreatePaymentResponse(
            order_id=order.order_id,
            payment_method=PaymentMethod.VNPAY,
            amount=order.total,
            payment_url=payment_url,
            message="Khởi tạo link thanh toán VNPAY thành công",
        )
