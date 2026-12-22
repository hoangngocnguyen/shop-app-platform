from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import MagicMock
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.app.core.config import settings
from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user, get_current_user_id
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.orders.enums.order_enums import OrderStatus, PaymentMethod, PaymentStatus
from src.app.modules.orders.model import Order, OrderDetail, OrderLog
from src.app.modules.payments.vnpay.service import VNPayService
from src.app.modules.products.model import Product
from src.app.modules.roles.model import Role
from src.app.modules.users.model import User


@pytest.fixture()
def order_payment_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = SessionLocal()

    role_user = Role(id=1, name="Khách hàng", code="USER")
    db.add(role_user)
    cat = Category(category_id=1, category_name="Phụ kiện", slug="phu-kien")
    db.add(cat)
    db.flush()

    user = User(
        auth_user_id=uuid.uuid4(),
        email="buyer@example.com",
        name="Người Mua",
        username="buyer_test",
        role_id=1,
    )
    other_user = User(
        auth_user_id=uuid.uuid4(),
        email="other@example.com",
        name="Người Khác",
        username="other_test",
        role_id=1,
    )
    db.add_all([user, other_user])
    db.flush()

    product = Product(
        product_id=1,
        category_id=1,
        product_name="Sạc dự phòng 10000mAh",
        price=Decimal("200000.00"),
        sale_price=Decimal("200000.00"),
        quantity=10,
        sold=2,
    )
    db.add(product)
    db.flush()

    order_pending = Order(
        order_id="OD261222000001AAAAAA",
        user_id=user.user_id,
        order_date=datetime.now(UTC),
        status=OrderStatus.PENDING.value,
        total=Decimal("400000.00"),
        shipping_recipient_name="Người Mua",
        shipping_phone="0901234567",
        shipping_province_code="01",
        shipping_province_name="Hà Nội",
        shipping_ward_code="00004",
        shipping_ward_name="Ba Đình",
        shipping_address_line="123 Kim Mã",
        payment_method=PaymentMethod.BANK_TRANSFER.value,
        payment_status=PaymentStatus.PENDING.value,
    )
    order_delivered = Order(
        order_id="OD261222000002BBBBBB",
        user_id=user.user_id,
        order_date=datetime.now(UTC),
        status=OrderStatus.DELIVERED.value,
        total=Decimal("200000.00"),
        shipping_recipient_name="Người Mua",
        shipping_phone="0901234567",
        shipping_province_code="01",
        shipping_province_name="Hà Nội",
        shipping_ward_code="00004",
        shipping_ward_name="Ba Đình",
        shipping_address_line="123 Kim Mã",
        payment_method=PaymentMethod.COD.value,
        payment_status=PaymentStatus.PENDING.value,
    )
    db.add_all([order_pending, order_delivered])
    db.flush()

    db.add_all(
        [
            OrderDetail(
                order_id=order_pending.order_id,
                product_id=1,
                quantity=2,
                price=Decimal("200000.00"),
            ),
            OrderDetail(
                order_id=order_delivered.order_id,
                product_id=1,
                quantity=1,
                price=Decimal("200000.00"),
            ),
            OrderLog(
                order_id=order_pending.order_id,
                status=OrderStatus.PENDING.value,
                description="Đơn hàng mới",
            ),
        ]
    )
    db.commit()

    yield db, user, other_user, product, order_pending, order_delivered

    app.dependency_overrides.clear()
    db.close()
    Base.metadata.drop_all(bind=engine)


def test_order_list_detail_complete_cancel_reorder(order_payment_db):
    """Kiểm tra trọn vẹn các API khách hàng: lý do hủy, danh sách, chi tiết, hoàn thành, hủy đơn và mua lại."""
    db, user, other_user, product, order_pending, order_delivered = order_payment_db
    mock_email_sender = MagicMock()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: user.user_id
    app.dependency_overrides[get_email_sender] = lambda: mock_email_sender

    client = TestClient(app)
    # 1. Lấy danh sách lý do hủy
    res_reasons = client.get("/api/v1/orders/cancellation-reasons")
    assert res_reasons.status_code == 200
    assert len(res_reasons.json()["data"]["items"]) >= 1

    # 2. Lấy danh sách đơn hàng của user
    res_list = client.get("/api/v1/orders")
    assert res_list.status_code == 200
    assert res_list.json()["data"]["total"] == 2

    # 3. Xem chi tiết đơn hàng
    res_detail = client.get(f"/api/v1/orders/{order_pending.order_id}")
    assert res_detail.status_code == 200
    assert res_detail.json()["data"]["order_id"] == order_pending.order_id

    # 4. Người khác xem chi tiết -> 404 (chống IDOR)
    app.dependency_overrides[get_current_user_id] = lambda: other_user.user_id
    res_forbidden = client.get(f"/api/v1/orders/{order_pending.order_id}")
    assert res_forbidden.status_code == 404

    # 5. Chủ đơn xác nhận hoàn thành đơn DELIVERED -> COMPLETED
    app.dependency_overrides[get_current_user_id] = lambda: user.user_id
    res_complete = client.patch(f"/api/v1/orders/{order_delivered.order_id}/complete")
    assert res_complete.status_code == 200
    assert res_complete.json()["data"]["status"] == OrderStatus.COMPLETED.value

    # 6. Mua lại đơn cũ (reorder) -> trả snapshot checkout
    res_reorder = client.post(f"/api/v1/orders/{order_delivered.order_id}/reorder")
    assert res_reorder.status_code == 200
    assert res_reorder.json()["data"]["items"][0]["product_id"] == 1

    # 7. Hủy đơn PENDING -> hoàn tồn kho (+2 -> 12) & gửi email hủy
    res_cancel = client.patch(
        f"/api/v1/orders/{order_pending.order_id}/cancel",
        json={"reason_code": "CHANGE_OF_MIND"},
    )
    assert res_cancel.status_code == 200
    assert res_cancel.json()["data"]["status"] == OrderStatus.CANCELLED.value

    db.refresh(product)
    assert product.quantity == 12
    mock_email_sender.send_order_cancelled.assert_called_once()


def test_payment_routes_create_sepay_webhook_and_vnpay_callbacks(order_payment_db, monkeypatch):
    """Kiểm tra các endpoint router /payments/create-payment, /sepay/webhook, /vnpay/return và /vnpay/ipn."""
    db, user, _, _, order_pending, order_delivered = order_payment_db

    monkeypatch.setattr(settings, "SEPAY_BANK_CODE", "ICB")
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NUMBER", "103879953916")
    monkeypatch.setattr(settings, "SEPAY_ACCOUNT_NAME", "HOANG SHOP")
    monkeypatch.setattr(settings, "SEPAY_API_KEY", "test-sepay-secret")
    monkeypatch.setattr(settings, "SEPAY_TRANSFER_PREFIX", "SEVQR")

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: user.user_id

    client = TestClient(app)
    # 1. Create payment cho BANK_TRANSFER -> trả qr_data
    res_qr = client.post(
        "/api/v1/payments/create-payment",
        json={"order_id": order_pending.order_id},
    )
    assert res_qr.status_code == 200
    assert res_qr.json()["data"]["qr_data"]["transfer_content"] == f"SEVQR {order_pending.order_id}"

    # 2. Create payment cho đơn DELIVERED (không hợp lệ) -> 400
    res_bad = client.post(
        "/api/v1/payments/create-payment",
        json={"order_id": order_delivered.order_id},
    )
    assert res_bad.status_code == 400

    # 3. SePay Webhook với Apikey hợp lệ -> cập nhật PAID
    res_webhook = client.post(
        "/api/v1/payments/sepay/webhook",
        headers={"Authorization": "Apikey test-sepay-secret"},
        json={
            "id": 555111,
            "gateway": "ICB",
            "transactionDate": "2026-12-22 10:00:00",
            "accountNumber": "103879953916",
            "code": order_pending.order_id,
            "content": f"SEVQR {order_pending.order_id}",
            "transferType": "in",
            "transferAmount": 400000,
            "referenceCode": "FT261222001",
        },
    )
    assert res_webhook.status_code == 200
    assert res_webhook.json() == {"success": True}

    db.refresh(order_pending)
    assert order_pending.payment_status == PaymentStatus.PAID.value

    # 4. VNPay Return & IPN endpoints
    monkeypatch.setattr(
        VNPayService,
        "handle_return",
        lambda self, params: {"is_valid": True, "response_code": "00"},
    )
    monkeypatch.setattr(
        VNPayService,
        "handle_ipn",
        lambda self, params: {"RspCode": "00", "Message": "Confirm Success"},
    )

    res_vnp_ret = client.get("/api/v1/payments/vnpay/vnpay-return?vnp_ResponseCode=00")
    assert res_vnp_ret.status_code == 200
    assert res_vnp_ret.json()["data"]["response_code"] == "00"

    res_vnp_ipn = client.get("/api/v1/payments/vnpay/vnpay-ipn?vnp_ResponseCode=00")
    assert res_vnp_ipn.status_code == 200
    assert res_vnp_ipn.json()["RspCode"] == "00"


def test_admin_order_routes_and_bulk_transitions(order_payment_db):
    db, user, other_user, product, order_pending, order_delivered = order_payment_db
    mock_email_sender = MagicMock()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_email_sender] = lambda: mock_email_sender
    client = TestClient(app)

    admin_role = Role(id=2, name="Quản trị viên", code="ADMIN")
    db.add(admin_role)
    db.flush()
    admin_user = User(
        auth_user_id=uuid.uuid4(),
        email="admin-orders@example.com",
        name="Admin Orders",
        role_id=2,
    )
    db.add(admin_user)
    db.flush()

    order_for_cancel = Order(
        order_id="OD261222000003CCCCCC",
        user_id=user.user_id,
        order_date=datetime.now(UTC),
        status=OrderStatus.PENDING.value,
        total=Decimal("400000.00"),
        shipping_recipient_name="Người Mua",
        shipping_phone="0901234567",
        shipping_province_code="01",
        shipping_province_name="Hà Nội",
        shipping_ward_code="00004",
        shipping_ward_name="Ba Đình",
        shipping_address_line="123 Kim Mã",
        payment_method=PaymentMethod.COD.value,
        payment_status=PaymentStatus.PENDING.value,
    )
    db.add(order_for_cancel)
    db.flush()
    db.add(
        OrderDetail(
            order_id=order_for_cancel.order_id,
            product_id=product.product_id,
            quantity=2,
            price=Decimal("200000.00"),
        )
    )
    db.commit()

    app.dependency_overrides[get_current_user] = lambda: admin_user
    app.dependency_overrides[get_current_user_id] = lambda: admin_user.user_id

    # 1. Statistics, cancellation reasons, list & detail
    res_stats = client.get("/api/v1/admin/orders/statistics")
    assert res_stats.status_code == 200

    res_reasons = client.get("/api/v1/admin/orders/cancellation-reasons")
    assert res_reasons.status_code == 200

    res_list = client.get("/api/v1/admin/orders?page=1&limit=10")
    assert res_list.status_code == 200
    assert res_list.json()["data"]["total"] >= 3

    res_detail = client.get(f"/api/v1/admin/orders/{order_pending.order_id}")
    assert res_detail.status_code == 200
    assert res_detail.json()["data"]["order_id"] == order_pending.order_id

    # 2. Single transitions: PENDING -> CONFIRMED -> SHIPPING -> DELIVERED
    res_confirm = client.patch(
        f"/api/v1/admin/orders/{order_pending.order_id}/confirm",
        json={"note": "Xác nhận đơn"},
    )
    assert res_confirm.status_code == 200
    assert res_confirm.json()["data"]["status"] == OrderStatus.PROCESSING.value

    res_ship = client.patch(
        f"/api/v1/admin/orders/{order_pending.order_id}/shipping",
        json={"note": "Giao cho shipper"},
    )
    assert res_ship.status_code == 200
    assert res_ship.json()["data"]["status"] == OrderStatus.SHIPPING.value

    res_deliv = client.patch(
        f"/api/v1/admin/orders/{order_pending.order_id}/delivered",
        json={"note": "Giao thành công"},
    )
    assert res_deliv.status_code == 200
    assert res_deliv.json()["data"]["status"] == OrderStatus.DELIVERED.value

    # 3. Bulk confirm + Admin cancel (restores stock)
    res_bulk = client.patch(
        "/api/v1/admin/orders/confirm",
        json={"order_ids": [order_for_cancel.order_id, "OD_NOT_FOUND"], "note": "Bulk"},
    )
    assert res_bulk.status_code == 200
    assert res_bulk.json()["data"]["success_count"] == 1
    assert res_bulk.json()["data"]["failure_count"] == 1

    qty_before_cancel = product.quantity
    res_admin_cancel = client.patch(
        f"/api/v1/admin/orders/{order_for_cancel.order_id}/cancel",
        json={"reason_code": "OUT_OF_STOCK", "note": "Hết hàng"},
    )
    assert res_admin_cancel.status_code == 200
    assert res_admin_cancel.json()["data"]["status"] == OrderStatus.CANCELLED.value
    db.refresh(product)
    assert product.quantity == qty_before_cancel + 2
