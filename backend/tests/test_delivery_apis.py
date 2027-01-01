"""
Kiểm thử API cho module Shipper Delivery:
1. GET /api/v1/shipper/orders/stats
2. GET /api/v1/shipper/orders/available
3. POST /api/v1/shipper/orders/{order_id}/pickup
4. GET /api/v1/shipper/orders/my
5. POST /api/v1/shipper/orders/{order_id}/deliver
6. POST /api/v1/shipper/orders/{order_id}/fail
7. Phân quyền RBAC (SHIPPER / ADMIN vs USER) & OrderLog extra_data
"""

import io
import os
import sys
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.app.core.auth import get_current_auth_id
from src.app.core.config import settings
from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.orders.model import Order, OrderDetail, OrderLog
from src.app.modules.products.model import Product
from src.app.modules.roles.model import Role
from src.app.modules.shipper.model import ShipperArea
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
    try:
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
        session.add_all(
            [
                ShipperArea(
                    shipper_id=shipper1.user_id,
                    province_code="79",
                    ward_code="26740",
                ),
                ShipperArea(
                    shipper_id=shipper2.user_id,
                    province_code="79",
                    ward_code="26740",
                ),
            ]
        )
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

        category = Category(category_id=1, category_name="Điện tử", slug="dien-tu")
        session.add(category)
        session.commit()

        product = Product(
            product_id=1,
            product_name="Tai nghe Bluetooth SPX",
            price=Decimal("175000.00"),
            quantity=20,
            sold=0,
            category_id=1,
        )
        session.add(product)
        session.commit()

        detail = OrderDetail(
            order_id="OD2612050001PROC",
            product_id=1,
            quantity=2,
            price=Decimal("175000.00"),
        )
        session.add(detail)
        session.commit()

        yield session
    finally:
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


def test_delivery_rbac_blocks_customer_but_allows_admin_read_only(db_session):
    admin = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="admin_1",
        email="admin1@shopapp.vn",
        name="Quản trị viên",
        role_id=1,
        is_blocked=False,
    )
    db_session.add(admin)
    db_session.commit()

    with _client_for_username(db_session, "customer_1") as client:
        resp = client.get("/api/v1/shipper/orders/available")
        assert resp.status_code == 403

    with _client_for_username(db_session, "admin_1") as client:
        resp = client.get("/api/v1/shipper/orders/available")
        assert resp.status_code == 200
        stats_resp = client.get("/api/v1/shipper/orders/stats")
        assert stats_resp.status_code == 403
        pickup_resp = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/pickup"
        )
        assert pickup_resp.status_code == 403
    app.dependency_overrides.clear()


def test_list_available_and_search(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        resp = client.get("/api/v1/shipper/orders/available")
        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is True
        assert body["data"]["total"] == 1
        available_ids = {item["id"] for item in body["data"]["items"]}
        assert available_ids == {"OD2612050001PROC"}
        processing_order = next(
            item for item in body["data"]["items"] if item["id"] == "OD2612050001PROC"
        )
        assert processing_order["shipping_address"] == ""

        search_resp = client.get("/api/v1/shipper/orders/available", params={"q": "Trần Văn Nam"})
        assert search_resp.status_code == 200
        assert search_resp.json()["data"]["total"] == 0

        code_search_resp = client.get(
            "/api/v1/shipper/orders/available",
            params={"q": "#OD2612050001PROC"},
        )
        assert code_search_resp.status_code == 200
        assert code_search_resp.json()["data"]["total"] == 1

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
        assert shipping_resp.status_code == 409
        assert shipping_resp.json()["error_code"] == "ORDER_ALREADY_CLAIMED"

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

        my_code_search_resp = client.get(
            "/api/v1/shipper/orders/my",
            params={"status": "SHIPPING", "q": "#OD2612050001PROC"},
        )
        assert my_code_search_resp.status_code == 200
        assert my_code_search_resp.json()["data"]["total"] == 1
        assert my_code_search_resp.json()["data"]["items"][0]["id"] == "OD2612050001PROC"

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


def test_available_includes_order_items_and_ward_search(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        resp = client.get("/api/v1/shipper/orders/available", params={"q": "Bến Nghé"})
        assert resp.status_code == 200
        items = resp.json()["data"]["items"]
        proc = next(o for o in items if o["id"] == "OD2612050001PROC")
        assert proc["total_items"] == 2
        assert len(proc["items"]) == 1
        assert proc["items"][0]["product_name"] == "Tai nghe Bluetooth SPX"
        assert proc["items"][0]["quantity"] == 2
    app.dependency_overrides.clear()


def test_shipper_stats_cod_and_daily_counts(db_session):
    shipper1 = db_session.query(User).filter(User.username == "shipper_1").first()
    customer = db_session.query(User).filter(User.username == "customer_1").first()
    now = datetime.now(UTC)

    # 1 đơn COD giao thành công hôm nay -> tính vào delivered_today và cod_collected_today
    cod_today = Order(
        order_id="OD2612060001COD",
        user_id=customer.user_id,
        order_date=now,
        status="DELIVERED",
        shipper_id=shipper1.user_id,
        shipping_at=now,
        delivered_at=now,
        total=Decimal("250000.00"),
        shipping_recipient_name="Khách COD",
        shipping_phone="0901000001",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="1 Lê Lợi",
        payment_method="COD",
        payment_status="PAID",
    )
    # 1 đơn VNPAY giao thành công hôm nay -> tính vào delivered_today, KHÔNG tính vào COD
    online_today = Order(
        order_id="OD2612060002VNP",
        user_id=customer.user_id,
        order_date=now,
        status="DELIVERED",
        shipper_id=shipper1.user_id,
        shipping_at=now,
        delivered_at=now,
        total=Decimal("500000.00"),
        shipping_recipient_name="Khách Online",
        shipping_phone="0901000002",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="2 Lê Lợi",
        payment_method="VNPAY",
        payment_status="PAID",
    )
    # 1 đơn COD giao hôm kia -> KHÔNG tính vào thống kê hôm nay
    cod_old = Order(
        order_id="OD2612010003OLD",
        user_id=customer.user_id,
        order_date=now - timedelta(days=3),
        status="DELIVERED",
        shipper_id=shipper1.user_id,
        shipping_at=now - timedelta(days=3),
        delivered_at=now - timedelta(days=3),
        total=Decimal("999000.00"),
        shipping_recipient_name="Khách Cũ",
        shipping_phone="0901000003",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="3 Lê Lợi",
        payment_method="COD",
        payment_status="PAID",
    )
    db_session.add_all([cod_today, online_today, cod_old])
    db_session.commit()

    with _client_for_username(db_session, "shipper_1") as client:
        # Nhận thêm 1 đơn đang giao
        pickup_resp = client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup")
        assert pickup_resp.status_code == 200

        stats_resp = client.get("/api/v1/shipper/orders/stats")
        assert stats_resp.status_code == 200
        stats = stats_resp.json()["data"]
        assert stats["shipping_count"] == 1
        assert stats["delivered_today_count"] == 2
        assert Decimal(str(stats["cod_collected_today"])) == Decimal("250000.00")

    with _client_for_username(db_session, "customer_1") as client:
        forbidden_resp = client.get("/api/v1/shipper/orders/stats")
        assert forbidden_resp.status_code == 403

    app.dependency_overrides.clear()


def test_fail_delivery_flow_requeue_and_return_on_third_attempt(db_session):
    with _client_for_username(db_session, "shipper_1") as client:
        # Không thể báo thất bại đơn của shipper khác (403)
        forbidden_resp = client.post(
            "/api/v1/shipper/orders/OD2612050002SHIP/fail",
            data={"reason_code": "CUSTOMER_UNREACHABLE"},
        )
        assert forbidden_resp.status_code == 403

        # Từ chối lý do không hợp lệ (422)
        invalid_reason = client.post(
            "/api/v1/shipper/orders/OD2612050002SHIP/fail",
            data={"reason_code": "UNKNOWN_REASON"},
        )
        assert invalid_reason.status_code == 422

        # Từ chối ảnh minh chứng sai định dạng (400)
        invalid_img = client.post(
            "/api/v1/shipper/orders/OD2612050002SHIP/fail",
            data={"reason_code": "CUSTOMER_UNREACHABLE"},
            files={"proof_image": ("doc.txt", io.BytesIO(b"bad"), "text/plain")},
        )
        assert invalid_img.status_code == 400

        # Không thể báo thất bại đơn chưa nhận (shipper_id is None -> 403)
        unassigned_resp = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/fail",
            data={"reason_code": "CUSTOMER_UNREACHABLE"},
        )
        assert unassigned_resp.status_code == 403

        # Không thể báo thất bại đơn của chính mình nhưng đã DELIVERED (-> 400)
        shipper1 = db_session.query(User).filter(User.username == "shipper_1").first()
        customer = db_session.query(User).filter(User.username == "customer_1").first()
        delivered_order = Order(
            order_id="OD2612060099DELIV",
            user_id=customer.user_id,
            order_date=datetime.now(UTC),
            status="DELIVERED",
            shipper_id=shipper1.user_id,
            shipping_at=datetime.now(UTC),
            delivered_at=datetime.now(UTC),
            total=Decimal("100000.00"),
            shipping_recipient_name="Khách Đã Giao",
            shipping_phone="0909998887",
            shipping_province_code="79",
            shipping_province_name="TP. Hồ Chí Minh",
            shipping_ward_code="26740",
            shipping_ward_name="Bến Nghé",
            shipping_address_line="99 Nguyễn Huệ",
            payment_method="COD",
            payment_status="PAID",
        )
        db_session.add(delivered_order)
        db_session.commit()

        bad_state = client.post(
            "/api/v1/shipper/orders/OD2612060099DELIV/fail",
            data={"reason_code": "CUSTOMER_UNREACHABLE"},
        )
        assert bad_state.status_code == 400

        # Lần 1: Nhận đơn -> Báo giao thất bại (có ảnh minh chứng) -> Trả về PROCESSING
        assert client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup").status_code == 200
        with patch(
            "src.app.modules.delivery.service.MediaService.upload_image",
            new=AsyncMock(
                return_value={
                    "url": "https://res.cloudinary.com/demo/fail-1.jpg",
                    "public_id": "fail-1",
                }
            ),
        ):
            fail_1 = client.post(
                "/api/v1/shipper/orders/OD2612050001PROC/fail",
                data={
                    "reason_code": "CUSTOMER_UNREACHABLE",
                    "note": "Gọi 3 cuộc không nghe máy",
                },
                files={"proof_image": ("call.jpg", io.BytesIO(b"fakejpeg"), "image/jpeg")},
            )
        assert fail_1.status_code == 200
        data_1 = fail_1.json()["data"]
        assert data_1["status"] == "PROCESSING"
        assert data_1["shipper_id"] is None
        assert data_1["failed_delivery_count"] == 1
        assert "Khách không nghe máy" in data_1["delivery_note"]

        # Đơn quay lại danh sách chờ giao
        avail_resp = client.get("/api/v1/shipper/orders/available")
        assert any(o["id"] == "OD2612050001PROC" for o in avail_resp.json()["data"]["items"])

        # Lần 2: Nhận lại -> Báo giao thất bại không kèm ảnh -> Trả về PROCESSING
        assert client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup").status_code == 200
        fail_2 = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/fail",
            data={"reason_code": "RESCHEDULE_REQUESTED", "note": "Khách hẹn chiều mai"},
        )
        assert fail_2.status_code == 200
        data_2 = fail_2.json()["data"]
        assert data_2["status"] == "PROCESSING"
        assert data_2["shipper_id"] is None
        assert data_2["failed_delivery_count"] == 2

        # Lần 3: Nhận lại -> Báo giao thất bại -> Chuyển sang RETURNED
        assert client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup").status_code == 200
        fail_3 = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/fail",
            data={"reason_code": "CUSTOMER_REFUSED", "note": "Khách từ chối nhận"},
        )
        assert fail_3.status_code == 200
        data_3 = fail_3.json()["data"]
        assert data_3["status"] == "RETURNED"
        assert data_3["failed_delivery_count"] == 3
        assert data_3["shipper_id"] is not None

        # Không còn xuất hiện trong danh sách chờ giao
        avail_after = client.get("/api/v1/shipper/orders/available")
        assert all(o["id"] != "OD2612050001PROC" for o in avail_after.json()["data"]["items"])

        # Kiểm tra OrderLog ghi đầy đủ extra_data
        logs = (
            db_session.query(OrderLog)
            .filter(OrderLog.order_id == "OD2612050001PROC")
            .order_by(OrderLog.id.asc())
            .all()
        )
        # 3 lần pickup + 3 lần fail = 6 logs
        assert len(logs) == 6
        fail_logs = [log for log in logs if (log.extra_data or {}).get("action") == "DELIVERY_FAILED"]
        assert len(fail_logs) == 3
        assert fail_logs[0].extra_data["failure_proof_url"] == "https://res.cloudinary.com/demo/fail-1.jpg"
        assert fail_logs[0].extra_data["attempt"] == 1
        assert fail_logs[2].extra_data["returned"] is True

    app.dependency_overrides.clear()


def test_delivery_requires_authentication_and_blocks_staff_or_blocked_shipper(db_session):
    """Chưa đăng nhập -> 401; role STAFF hoặc shipper bị khóa -> 403."""
    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as unauth_client:
        assert unauth_client.get("/api/v1/shipper/orders/stats").status_code == 401
        assert unauth_client.get("/api/v1/shipper/orders/available").status_code == 401
        assert unauth_client.get("/api/v1/shipper/orders/my").status_code == 401
        assert unauth_client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup").status_code == 401
        assert (
            unauth_client.post(
                "/api/v1/shipper/orders/OD2612050001PROC/deliver",
                files={"proof_image": ("p.jpg", io.BytesIO(b"img"), "image/jpeg")},
            ).status_code
            == 401
        )
        assert (
            unauth_client.post(
                "/api/v1/shipper/orders/OD2612050001PROC/fail",
                data={"reason_code": "CUSTOMER_UNREACHABLE"},
            ).status_code
            == 401
        )

    staff_role = Role(id=3, code="STAFF", name="Nhân viên")
    db_session.add(staff_role)
    db_session.commit()

    staff_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="staff_1",
        email="staff1@shopapp.vn",
        name="Nhân viên",
        role_id=3,
        is_blocked=False,
    )
    blocked_shipper = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="shipper_blocked",
        email="blocked_shipper@shopapp.vn",
        name="Shipper Bị Khóa",
        role_id=4,
        is_blocked=True,
    )
    db_session.add_all([staff_user, blocked_shipper])
    db_session.commit()

    with _client_for_username(db_session, "staff_1") as client:
        resp = client.get("/api/v1/shipper/orders/available")
        assert resp.status_code == 403
        assert resp.json()["error_code"] == "FORBIDDEN_ROLE"

    # Kiểm tra qua get_current_user thật (chỉ override get_current_auth_id) để xác nhận shipper bị khóa nhận 403
    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_auth_id] = lambda: blocked_shipper.auth_user_id
    with TestClient(app) as blocked_client:
        resp = blocked_client.get("/api/v1/shipper/orders/stats")
        assert resp.status_code == 403
        assert resp.json()["error_code"] == "ACCOUNT_LOCKED"

    app.dependency_overrides.clear()


def test_delivery_pagination_query_validation_and_my_orders_filters(db_session):
    """Kiểm tra phân trang available/my, validate page/limit và lọc status DELIVERED/RETURNED/all."""
    shipper1 = db_session.query(User).filter(User.username == "shipper_1").first()
    customer = db_session.query(User).filter(User.username == "customer_1").first()
    now = datetime.now(UTC)

    completed_order = Order(
        order_id="OD2612060101COMP",
        user_id=customer.user_id,
        order_date=now - timedelta(hours=2),
        status="COMPLETED",
        shipper_id=shipper1.user_id,
        shipping_at=now - timedelta(hours=2),
        delivered_at=now - timedelta(hours=1),
        total=Decimal("150000.00"),
        shipping_recipient_name="Khách Hoàn Tất",
        shipping_phone="0902223331",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="10 Đồng Khởi",
        payment_method="COD",
        payment_status="PAID",
    )
    returned_order = Order(
        order_id="OD2612060102RET",
        user_id=customer.user_id,
        order_date=now - timedelta(hours=3),
        status="RETURNED",
        shipper_id=shipper1.user_id,
        shipping_at=now - timedelta(hours=3),
        failed_delivery_count=3,
        total=Decimal("220000.00"),
        shipping_recipient_name="Khách Hoàn Trả",
        shipping_phone="0902223332",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="20 Đồng Khởi",
        payment_method="COD",
        payment_status="PENDING",
    )
    cancelled_order = Order(
        order_id="OD2612060103CANC",
        user_id=customer.user_id,
        order_date=now - timedelta(hours=4),
        status="CANCELLED",
        shipper_id=shipper1.user_id,
        total=Decimal("120000.00"),
        shipping_recipient_name="Khách Hủy",
        shipping_phone="0902223333",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="30 Đồng Khởi",
        payment_method="COD",
        payment_status="PENDING",
    )
    db_session.add_all([completed_order, returned_order, cancelled_order])
    db_session.commit()

    with _client_for_username(db_session, "shipper_1") as client:
        # Available pagination
        avail_p1 = client.get("/api/v1/shipper/orders/available", params={"page": 1, "limit": 1})
        assert avail_p1.status_code == 200
        assert avail_p1.json()["data"]["total"] == 1
        assert len(avail_p1.json()["data"]["items"]) == 1

        avail_p2 = client.get("/api/v1/shipper/orders/available", params={"page": 2, "limit": 1})
        assert avail_p2.status_code == 200
        assert len(avail_p2.json()["data"]["items"]) == 0

        # Query validation
        assert client.get("/api/v1/shipper/orders/available", params={"page": 0}).status_code == 422
        assert client.get("/api/v1/shipper/orders/available", params={"limit": 51}).status_code == 422
        assert client.get("/api/v1/shipper/orders/my", params={"page": 0}).status_code == 422
        assert client.get("/api/v1/shipper/orders/my", params={"limit": 51}).status_code == 422

        # Filter DELIVERED includes COMPLETED
        deliv_resp = client.get("/api/v1/shipper/orders/my", params={"status": "DELIVERED"})
        assert deliv_resp.status_code == 200
        assert deliv_resp.json()["data"]["total"] == 1
        assert deliv_resp.json()["data"]["items"][0]["id"] == "OD2612060101COMP"

        # Filter RETURNED
        ret_resp = client.get("/api/v1/shipper/orders/my", params={"status": "RETURNED"})
        assert ret_resp.status_code == 200
        assert ret_resp.json()["data"]["total"] == 1
        assert ret_resp.json()["data"]["items"][0]["id"] == "OD2612060102RET"

        # Omit status -> includes SHIPPING, DELIVERED, COMPLETED, RETURNED (excludes CANCELLED)
        all_resp = client.get("/api/v1/shipper/orders/my")
        assert all_resp.status_code == 200
        ids = {item["id"] for item in all_resp.json()["data"]["items"]}
        assert ids == {"OD2612060101COMP", "OD2612060102RET"}

    app.dependency_overrides.clear()


def test_pickup_conflict_on_finished_order_and_deliver_edge_cases(db_session):
    """Kiểm tra pickup đơn đã giao -> 409, và các edge cases của /deliver."""
    shipper1 = db_session.query(User).filter(User.username == "shipper_1").first()
    customer = db_session.query(User).filter(User.username == "customer_1").first()
    now = datetime.now(UTC)

    delivered_order = Order(
        order_id="OD2612060201DONE",
        user_id=customer.user_id,
        order_date=now,
        status="DELIVERED",
        shipper_id=shipper1.user_id,
        shipping_at=now,
        delivered_at=now,
        total=Decimal("100000.00"),
        shipping_recipient_name="Khách Xong",
        shipping_phone="0903334441",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="26740",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="50 Lê Lợi",
        payment_method="COD",
        payment_status="PAID",
    )
    db_session.add(delivered_order)
    db_session.commit()

    with _client_for_username(db_session, "shipper_1") as client:
        # Pickup đơn đã DELIVERED -> 409 ORDER_ALREADY_CLAIMED
        conflict_done = client.post("/api/v1/shipper/orders/OD2612060201DONE/pickup")
        assert conflict_done.status_code == 409
        assert conflict_done.json()["error_code"] == "ORDER_ALREADY_CLAIMED"

        # Deliver đơn không tồn tại -> 404
        resp_404 = client.post(
            "/api/v1/shipper/orders/NONEXISTENT/deliver",
            files={"proof_image": ("proof.png", io.BytesIO(b"fakepng"), "image/png")},
        )
        assert resp_404.status_code == 404

        # Deliver thiếu file ảnh -> 422
        resp_422 = client.post("/api/v1/shipper/orders/OD2612050001PROC/deliver")
        assert resp_422.status_code == 422

        # Deliver đơn thuộc shipper nhưng đang DELIVERED (không phải SHIPPING) -> 400
        resp_bad_state = client.post(
            "/api/v1/shipper/orders/OD2612060201DONE/deliver",
            files={"proof_image": ("proof.webp", io.BytesIO(b"fakewebp"), "image/webp")},
        )
        assert resp_bad_state.status_code == 400

        # Nhận đơn để test validate file
        assert client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup").status_code == 200

        # File rỗng 0 byte -> 400
        resp_empty = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/deliver",
            files={"proof_image": ("empty.jpg", io.BytesIO(b""), "image/jpeg")},
        )
        assert resp_empty.status_code == 400

        # File vượt quá 5MB -> 400
        oversized_bytes = b"a" * (5 * 1024 * 1024 + 1)
        resp_large = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/deliver",
            files={"proof_image": ("big.jpg", io.BytesIO(oversized_bytes), "image/jpeg")},
        )
        assert resp_large.status_code == 400

        # MediaService trả về thiếu url -> 500 MEDIA_UPLOAD_FAILED
        with patch(
            "src.app.modules.delivery.service.MediaService.upload_image",
            new=AsyncMock(return_value={"public_id": "missing-url"}),
        ):
            resp_no_url = client.post(
                "/api/v1/shipper/orders/OD2612050001PROC/deliver",
                files={"proof_image": ("proof.png", io.BytesIO(b"fakepng"), "image/png")},
            )
        assert resp_no_url.status_code == 500
        assert resp_no_url.json()["error_code"] == "MEDIA_UPLOAD_FAILED"

        # Giao thành công với PNG + note có khoảng trắng
        with patch(
            "src.app.modules.delivery.service.MediaService.upload_image",
            new=AsyncMock(return_value={"url": "https://res.cloudinary.com/demo/png.png", "public_id": "p2"}),
        ):
            resp_ok = client.post(
                "/api/v1/shipper/orders/OD2612050001PROC/deliver",
                data={"note": "  Giao tận tay khách  "},
                files={"proof_image": ("proof.png", io.BytesIO(b"fakepng"), "image/png")},
            )
        assert resp_ok.status_code == 200
        assert resp_ok.json()["data"]["delivery_note"] == "Giao tận tay khách"

    app.dependency_overrides.clear()


def test_fail_delivery_edge_cases(db_session):
    """Kiểm tra /fail với 404, thiếu reason_code (422), ảnh quá 5MB (400), và không truyền note."""
    with _client_for_username(db_session, "shipper_1") as client:
        # 404 khi đơn không tồn tại
        resp_404 = client.post(
            "/api/v1/shipper/orders/NONEXISTENT/fail",
            data={"reason_code": "INVALID_ADDRESS_OR_PHONE"},
        )
        assert resp_404.status_code == 404

        # 422 khi thiếu reason_code
        resp_422 = client.post("/api/v1/shipper/orders/OD2612050001PROC/fail")
        assert resp_422.status_code == 422

        assert client.post("/api/v1/shipper/orders/OD2612050001PROC/pickup").status_code == 200

        # Ảnh vượt quá 5MB -> 400
        oversized_bytes = b"x" * (5 * 1024 * 1024 + 1)
        resp_large = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/fail",
            data={"reason_code": "INVALID_ADDRESS_OR_PHONE"},
            files={"proof_image": ("big.webp", io.BytesIO(oversized_bytes), "image/webp")},
        )
        assert resp_large.status_code == 400

        # Báo thất bại không kèm note -> delivery_note là nhãn chuẩn của reason_code
        resp_ok = client.post(
            "/api/v1/shipper/orders/OD2612050001PROC/fail",
            data={"reason_code": "INVALID_ADDRESS_OR_PHONE"},
        )
        assert resp_ok.status_code == 200
        assert resp_ok.json()["data"]["delivery_note"] == "Sai địa chỉ hoặc sai số điện thoại"

    app.dependency_overrides.clear()
