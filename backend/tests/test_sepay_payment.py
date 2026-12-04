from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import MagicMock
import uuid

from fastapi.testclient import TestClient

from src.app.core.config import settings
from src.app.core.database import get_db
from src.app.core.exceptions import AppException
from src.app.main import app
from src.app.modules.orders.enums.order_enums import PaymentMethod, PaymentStatus
from src.app.modules.orders.model import Order
from src.app.modules.payments.schemas import CreatePaymentRequest
from src.app.modules.payments.sepay.schemas import SepayWebhookPayload
from src.app.modules.payments.sepay.service import SepayService
from src.app.modules.payments.service import PaymentService


def _make_mock_order(
    *,
    order_id: str = "OD998877",
    total: Decimal = Decimal("500000.00"),
    payment_method: str = PaymentMethod.BANK_TRANSFER.value,
    payment_status: str = PaymentStatus.PENDING.value,
) -> MagicMock:
    order = MagicMock(spec=Order)
    order.order_id = order_id
    order.user_id = uuid.uuid4()
    order.total = total
    order.status = "PENDING"
    order.payment_status = payment_status
    order.payment_method = payment_method
    order.order_date = datetime.now(UTC)
    return order


def test_sepay_create_payment_returns_qr_data(monkeypatch):
    """Kiểm tra PaymentService.create_payment trả về đúng qr_data cho BANK_TRANSFER."""
    monkeypatch.setattr(settings, "SEPAY_BANK_CODE", "MB")
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "0123456789")
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NAME", "HOANG SHOP")
    monkeypatch.setattr(settings, "SEPAY_QR_TEMPLATE", "compact")
    monkeypatch.setattr(settings, "SEPAY_TRANSFER_PREFIX", "SEVQR")

    mock_db = MagicMock()
    service = PaymentService(mock_db)
    order = _make_mock_order(order_id="OD998877", total=Decimal("500000.00"))
    service.order_repo.get_order_by_id = MagicMock(return_value=order)

    res = service.create_payment(
        user_id=order.user_id,
        request=CreatePaymentRequest(order_id="OD998877"),
    )

    assert res.payment_method == PaymentMethod.BANK_TRANSFER
    assert res.payment_url is None
    assert res.qr_data is not None
    assert "https://qr.sepay.vn/img?" in res.qr_data.qr_url
    assert "acc=0123456789" in res.qr_data.qr_url
    assert "bank=MB" in res.qr_data.qr_url
    assert "amount=500000" in res.qr_data.qr_url
    assert "des=SEVQR+OD998877" in res.qr_data.qr_url
    assert res.qr_data.transfer_content == "SEVQR OD998877"
    assert res.qr_data.account_name == "HOANG SHOP"
    assert res.payment_expires_at is not None
    assert res.qr_data.expires_at == res.payment_expires_at
    assert res.qr_data.expires_at > datetime.now(UTC)


def test_sepay_create_payment_unconfigured_raises_503(monkeypatch):
    """Kiểm tra báo lỗi 503 rõ ràng khi chưa cấu hình tài khoản ngân hàng SePay."""
    monkeypatch.setattr(settings, "SEPAY_BANK_CODE", "")
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "")

    mock_db = MagicMock()
    service = PaymentService(mock_db)
    order = _make_mock_order()
    service.order_repo.get_order_by_id = MagicMock(return_value=order)

    try:
        service.create_payment(
            user_id=order.user_id,
            request=CreatePaymentRequest(order_id=order.order_id),
        )
        assert False, "Expected AppException when SePay is not configured"
    except AppException as exc:
        assert exc.status_code == 503
        assert exc.error_code == "SEPAY_NOT_CONFIGURED"


def test_sepay_webhook_requires_valid_apikey(monkeypatch):
    """Kiểm tra POST /api/v1/payments/sepay/webhook chặn 401 khi thiếu hoặc sai Apikey."""
    monkeypatch.setattr(settings, "SEPAY_API_KEY", "secret-sepay-key")
    app.dependency_overrides[get_db] = lambda: MagicMock()

    payload = {
        "id": 92704,
        "gateway": "MBBank",
        "transactionDate": "2026-12-02 18:00:00",
        "accountNumber": "0123456789",
        "code": "OD998877",
        "content": "OD998877 chuyen khoan",
        "transferType": "in",
        "transferAmount": 500000,
    }

    try:
        with TestClient(app) as client:
            res_missing = client.post("/api/v1/payments/sepay/webhook", json=payload)
            assert res_missing.status_code == 401

            res_wrong = client.post(
                "/api/v1/payments/sepay/webhook",
                json=payload,
                headers={"Authorization": "Apikey wrong-key"},
            )
            assert res_wrong.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_sepay_webhook_marks_order_paid_and_idempotent(monkeypatch):
    """Kiểm tra webhook xác nhận PAID khi đủ tiền và idempotent khi SePay gửi lại."""
    monkeypatch.setattr(settings, "SEPAY_API_KEY", "secret-sepay-key")
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "0123456789")
    mock_db = MagicMock()
    order = _make_mock_order(order_id="OD998877", total=Decimal("500000.00"))

    service = SepayService(db=mock_db)
    service.order_repo = MagicMock()
    service.order_repo.get_order_by_id.return_value = order

    payload = SepayWebhookPayload(
        id=92704,
        gateway="MBBank",
        transactionDate="2026-12-02 18:00:00",
        accountNumber="0123456789",
        code=None,
        content="Thanh toan don OD998877",
        transferType="in",
        transferAmount=Decimal("500000"),
        referenceCode="FT2612029999",
    )

    res_first = service.handle_webhook(payload)
    assert res_first == {"success": True}
    assert order.payment_status == PaymentStatus.PAID.value
    assert service.order_repo.add_order_log.call_count == 1
    assert mock_db.commit.call_count == 1

    # Gửi lại cùng webhook (idempotency) -> không ghi thêm log hay commit lại
    res_second = service.handle_webhook(payload)
    assert res_second == {"success": True}
    assert service.order_repo.add_order_log.call_count == 1


def test_sepay_webhook_underpayment_keeps_pending(monkeypatch):
    """Kiểm tra chuyển thiếu tiền: giữ PENDING và ghi OrderLog cảnh báo."""
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "0123456789")
    mock_db = MagicMock()
    order = _make_mock_order(order_id="OD998877", total=Decimal("500000.00"))

    service = SepayService(db=mock_db)
    service.order_repo = MagicMock()
    service.order_repo.get_order_by_id.return_value = order

    payload = SepayWebhookPayload(
        id=92705,
        gateway="Vietcombank",
        transactionDate="2026-12-02 18:05:00",
        accountNumber="0123456789",
        code="OD998877",
        content="OD998877",
        transferType="in",
        transferAmount=Decimal("300000"),
        referenceCode="FT2612028888",
    )

    res = service.handle_webhook(payload)
    assert res == {"success": True}
    assert order.payment_status == PaymentStatus.PENDING.value
    assert service.order_repo.add_order_log.call_count == 1
    assert mock_db.commit.call_count == 1


def test_sepay_webhook_ignores_outgoing_transfer():
    """Kiểm tra giao dịch tiền ra (`transferType='out'`) bị bỏ qua an toàn."""
    mock_db = MagicMock()
    service = SepayService(db=mock_db)
    service.order_repo = MagicMock()

    payload = SepayWebhookPayload(
        id=92706,
        gateway="MBBank",
        transactionDate="2026-12-02 18:10:00",
        accountNumber="0123456789",
        code="OD998877",
        content="Rut tien",
        transferType="out",
        transferAmount=Decimal("500000"),
    )

    res = service.handle_webhook(payload)
    assert res == {"success": True}
    service.order_repo.get_order_by_id.assert_not_called()


def test_sepay_webhook_ignores_mismatched_account_number(monkeypatch):
    """Kiểm tra bỏ qua webhook nếu accountNumber không khớp SEPAY_ACCOUNT_NUMBER đã cấu hình."""
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "103879953916")
    mock_db = MagicMock()
    service = SepayService(db=mock_db)
    service.order_repo = MagicMock()

    payload = SepayWebhookPayload(
        id=92707,
        gateway="ICB",
        transactionDate="2026-12-04 12:00:00",
        accountNumber="999999999999",
        code="OD998877",
        content="OD998877",
        transferType="in",
        transferAmount=Decimal("500000"),
    )

    res = service.handle_webhook(payload)
    assert res == {"success": True}
    service.order_repo.get_order_by_id.assert_not_called()


def test_sepay_webhook_cancelled_order_does_not_mark_paid(monkeypatch):
    """Kiểm tra đơn đã CANCELLED nhận tiền vào vẫn giữ nguyên PENDING và ghi log cảnh báo hoàn tiền."""
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "")
    mock_db = MagicMock()
    order = _make_mock_order(order_id="OD998877", total=Decimal("40000.00"))
    order.status = "CANCELLED"

    service = SepayService(db=mock_db)
    service.order_repo = MagicMock()
    service.order_repo.get_order_by_id.return_value = order

    payload = SepayWebhookPayload(
        id=92708,
        gateway="ICB",
        transactionDate="2026-12-04 12:05:00",
        accountNumber="103879953916",
        code="OD998877",
        content="OD998877",
        transferType="in",
        transferAmount=Decimal("40000"),
        referenceCode="FT2612040001",
    )

    res = service.handle_webhook(payload)
    assert res == {"success": True}
    assert order.payment_status == PaymentStatus.PENDING.value
    assert service.order_repo.add_order_log.call_count == 1
    assert mock_db.commit.call_count == 1
