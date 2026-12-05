"""
Kiểm thử API cho module Shipper Delivery:
1. GET /api/v1/shipper/orders/available
2. POST /api/v1/shipper/orders/{order_id}/pickup
3. GET /api/v1/shipper/orders/my
4. POST /api/v1/shipper/orders/{order_id}/deliver
5. Phân quyền RBAC (SHIPPER / ADMIN vs USER)
"""

import io
import os
import sys
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.app.core.config import settings
from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.main import app
from src.app.modules.orders.model import Order, OrderLog
from src.app.modules.roles.model import Role
from src.app.modules.users.model import User

TEST_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=test_engine
)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()

    admin_role = Role(id=1, code="ADMIN", name="Quản trị viên")
    user_role = Role(id=2, code="USER", name="Khách hàng")
    shipper_role = Role(id=4, code="SHIPPER", name="Nhân viên giao hàng")
    session.add_all([admin_role, user_role, shipper_role])
    session.commit()

    customer = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="customer_1",
        email="customer1@shopapp.vn",
        name="Khách Hàng",
        role_id=2,
        is_blocked=False,
    )
    shipper1 = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="shipper_1",
        email="shipper1@shopapp.vn",
        name="Shipper Một",
        role_id=4,
        is_blocked=False,
    )
    shipper2 = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="shipper_2",
        email="shipper2@shopapp.vn",
        name="Shipper Hai",
        role_id=4,
        is_blocked=False,
    )
    session.add_all([customer, shipper1, shipper2])
    session.commit()

    order_processing = Order(
        order_id="OD2612050001PROC",
        user_id=customer.user_id,
        order_date=datetime.now(UTC),
        status="PROCESSING",
        total=Decimal("350000.00"),
        shipping_recipient_name="Trần Văn Nam",
        shipping_phone="0901112223",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="12 Nguyễn Huệ",
        payment_method="COD",
        payment_status="PENDING",
    )
    order_shipping_s2 = Order(
        order_id="OD2612050002SHIP",
        user_id=customer.user_id,
        order_date=datetime.now(UTC),
        status="SHIPPING",
        shipper_id=shipper2.user_id,
        shipping_at=datetime.now(UTC),
        total=Decimal("420000.00"),
        shipping_recipient_name="Lê Thị Lan",
        shipping_phone="0904445556",
        shipping_province_code="01",
        shipping_province_name="Hà Nội",
        shipping_ward_code="00001",
        shipping_ward_name="Tràng Tiền",
        shipping_address_line="88 Hai Bà Trưng",
        payment_method="COD",
        payment_status="PENDING",
    )
    order_shipping_unassigned = Order(
        order_id="OD2612050003SHIP",
        user_id=customer.user_id,
        order_date=datetime.now(UTC),
        status="SHIPPING",
        shipper_id=None,
        shipping_at=datetime.now(UTC),
        total=Decimal("280000.00"),
        shipping_recipient_name="Phạm Minh An",
        shipping_phone="0907778888",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="45 Đồng Khởi",
        payment_method="COD",
        payment_status="PENDING",
    )
    order_online_unpaid = Order(
        order_id="OD2612050004VNP",
        user_id=customer.user_id,
        order_date=datetime.now(UTC),
        status="PROCESSING",
        total=Decimal("190000.00"),
        shipping_recipient_name="Nguyễn Minh Hà",
        shipping_phone="0908889999",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="10 Lê Lợi",
        payment_method="VNPAY",
        payment_status="PENDING",
    )
    session.add_all(
        [
            order_processing,
            order_shipping_s2,
            order_shipping_unassigned,
            order_online_unpaid,
        ]
    )
    session.commit()

    yield session

    session.close()
    Base.metadata.drop_all(bind=test_engine)


def _client_for_username(db_session, username: str):
    def override_get_db():
        yield db_session

    user = db_session.query(User).filter(User.username == username).first()

    def override_get_current_user():
        return user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    return TestClient(app)


def test_delivery_rbac_blocks_customer(db_session):
    with _client_for_username(db_session, "customer_1") as client:
        resp = client.get("/api/v1/shipper/orders/available")
        assert resp.status_code == 403
    app.dependency_overrides.clear()


def test_list_available_and_search(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        resp = client.get("/api/v1/shipper/orders/available")
        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is True
        assert body["data"]["total"] == 2
        available_ids = {item["id"] for item in body["data"]["items"]}
        assert available_ids == {"OD2612050001PROC", "OD2612050003SHIP"}
        processing_order = next(
            item for item in body["data"]["items"] if item["id"] == "OD2612050001PROC"
        )
        assert "12 Nguyễn Huệ" in processing_order["shipping_address"]

        search_resp = client.get("/api/v1/shipper/orders/available", params={"q": "Trần Văn Nam"})
        assert search_resp.status_code == 200
        assert search_resp.json()["data"]["total"] == 1

        miss_resp = client.get("/api/v1/shipper/orders/available", params={"q": "Không tồn tại"})
        assert miss_resp.status_code == 200
        assert miss_resp.json()["data"]["total"] == 0
    app.dependency_overrides.clear()


def test_pickup_order_atomic_and_conflict(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        resp = client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup")
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["status"] == "SHIPPING"
        assert data["shipper_id"] is not None
        assert data["shipping_at"] is not None

        shipping_resp = client.post("/api/v1/shipper/orders/OD2612050003SHIP/pickup")
        assert shipping_resp.status_code == 200
        shipping_data = shipping_resp.json()["data"]
        assert shipping_data["status"] == "SHIPPING"
        assert shipping_data["shipper_id"] is not None
        assert shipping_data["shipping_at"] is not None

        conflict_resp = client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup")
        assert conflict_resp.status_code == 409

        not_found_resp = client.post("/api/v1/shipper/orders/NONEXISTENT/pickup")
        assert not_found_resp.status_code == 404
    app.dependency_overrides.clear()


def test_unpaid_online_order_cannot_be_claimed_or_delivered(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        pickup_resp = client.post("/api/v1/shipper/orders/OD2612050004VNP/pickup")
        assert pickup_resp.status_code == 400
        assert pickup_resp.json()["error_code"] == "PAYMENT_REQUIRED"

        order = db_session.get(Order, "OD2612050004VNP")
        shipper = db_session.query(User).filter(User.username == "shipper_1").first()
        assert order is not None
        assert shipper is not None
        assert order.shipper_id is None

        order.status = "SHIPPING"
        order.shipper_id = shipper.user_id
        db_session.commit()

        delivery_resp = client.post(
            "/api/v1/shipper/orders/OD2612050004VNP/deliver",
            files={"proof_image": ("proof.jpg", io.BytesIO(b"fakejpeg"), "image/jpeg")},
        )
        assert delivery_resp.status_code == 400
        assert delivery_resp.json()["error_code"] == "PAYMENT_REQUIRED"

        db_session.refresh(order)
        assert order.status == "SHIPPING"
        assert order.payment_status == "PENDING"
        assert order.delivery_proof_url is None

        order.status = "PROCESSING"
        order.shipper_id = None
        order.payment_status = "PAID"
        db_session.commit()

        paid_pickup_resp = client.post(
            "/api/v1/shipper/orders/OD2612050004VNP/pickup"
        )
        assert paid_pickup_resp.status_code == 200

        with patch(
            "src.app.modules.delivery.service.MediaService.upload_image",
            new=AsyncMock(
                return_value={
                    "url": "https://res.cloudinary.com/demo/online-proof.jpg",
                    "public_id": "online-proof",
                }
            ),
        ):
            paid_delivery_resp = client.post(
                "/api/v1/shipper/orders/OD2612050004VNP/deliver",
                files={
                    "proof_image": (
                        "proof.jpg",
                        io.BytesIO(b"fakejpeg"),
                        "image/jpeg",
                    )
                },
            )
        assert paid_delivery_resp.status_code == 200
        assert paid_delivery_resp.json()["data"]["payment_status"] == "PAID"
    app.dependency_overrides.clear()


def test_my_orders_and_confirm_delivery(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        pickup = client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup")
        assert pickup.status_code == 200

        my_resp = client.get("/api/v1/shipper/orders/my", params={"status": "SHIPPING"})
        assert my_resp.status_code == 200
        assert my_resp.json()["data"]["total"] == 1

        # Reject invalid mime type
        bad_file = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/deliver",
            files={"proof_image": ("note.txt", io.BytesIO(b"hello"), "text/plain")},
        )
        assert bad_file.status_code == 400

        # Reject order belonging to another shipper
        other_order = client.post(
            "/api/v1/shipper/orders/OD2612050002SHIP/deliver",
            files={"proof_image": ("proof.jpg", io.BytesIO(b"fakejpeg"), "image/jpeg")},
        )
        assert other_order.status_code == 403

        # Successful delivery with mocked MediaService
        with patch(
            "src.app.modules.delivery.service.MediaService.upload_image",
            new=AsyncMock(return_value={"url": "https://res.cloudinary.com/demo/proof.jpg", "public_id": "p1"}),
        ):
            ok_resp = client.post(
                "/api/v1/shipper/orders/OD2612050001PROC/deliver",
                files={"proof_image": ("proof.jpg", io.BytesIO(b"fakejpeg"), "image/jpeg")},
            )
            assert ok_resp.status_code == 200
            delivered = ok_resp.json()["data"]
            assert delivered["status"] == "DELIVERED"
            assert delivered["delivery_proof_url"] == "https://res.cloudinary.com/demo/proof.jpg"
            assert delivered["payment_status"] == "PAID"

        logs = (
            db_session.query(OrderLog)
            .filter(OrderLog.order_id == "OD2612050001PROC")
            .all()
        )
        assert len(logs) == 2
    app.dependency_overrides.clear()


def test_confirm_delivery_reports_missing_cloudinary_config_with_cors(
    db_session, monkeypatch
):
    monkeypatch.setattr(settings, "CLOUDINARY_CLOUD_NAME", "")
    monkeypatch.setattr(settings, "CLOUDINARY_API_KEY", "")
    monkeypatch.setattr(settings, "CLOUDINARY_API_SECRET", "")

    with _client_for_username(db_session, "shipper_1") as client:
        pickup = client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup")
        assert pickup.status_code == 200

        response = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/deliver",
            headers={"Origin": "http://localhost:3000"},
            files={"proof_image": ("proof.jpg", io.BytesIO(b"fakejpeg"), "image/jpeg")},
        )

        assert response.status_code == 503
        assert (
            response.headers["access-control-allow-origin"]
            == "http://localhost:3000"
        )
        assert response.json()["error_code"] == "MEDIA_STORAGE_NOT_CONFIGURED"
        assert db_session.get(Order, "OD2612050001PROC").status == "SHIPPING"

    app.dependency_overrides.clear()
