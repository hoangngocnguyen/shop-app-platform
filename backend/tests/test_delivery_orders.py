import os
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import UTC, datetime
from decimal import Decimal
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.core.exceptions import AppException
from src.app.main import app
from src.app.modules.delivery.service import pickup_order
from src.app.modules.orders.model import Order
from src.app.modules.roles.model import Role
from src.app.modules.users.model import User


@pytest.fixture
def delivery_data(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'delivery.db'}",
        connect_args={"check_same_thread": False, "timeout": 20},
    )
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(bind=engine, autoflush=False)
    db = session_factory()

    customer_role = Role(id=1, code="USER", name="Khách hàng")
    shipper_role = Role(id=2, code="SHIPPER", name="Nhân viên giao hàng")
    admin_role = Role(id=3, code="ADMIN", name="Quản trị viên")
    db.add_all([customer_role, shipper_role, admin_role])
    customer = User(user_id=uuid.uuid4(), username="customer", role_id=1, is_blocked=False)
    shipper_a = User(user_id=uuid.uuid4(), username="shipper-a", role_id=2, is_blocked=False)
    shipper_b = User(user_id=uuid.uuid4(), username="shipper-b", role_id=2, is_blocked=False)
    admin = User(user_id=uuid.uuid4(), username="admin", role_id=3, is_blocked=False)
    db.add_all([customer, shipper_a, shipper_b, admin])
    db.flush()

    def make_order(order_id: str, order_status: str, shipper: User | None = None) -> Order:
        return Order(
            order_id=order_id,
            user_id=customer.user_id,
            shipper_id=shipper.user_id if shipper else None,
            order_date=datetime.now(UTC),
            status=order_status,
            total=Decimal("125000.00"),
            shipping_recipient_name="Nguyễn Văn A",
            shipping_phone="0900000000",
            shipping_province_code="79",
            shipping_province_name="TP. Hồ Chí Minh",
            shipping_ward_code="26740",
            shipping_ward_name="Bến Nghé",
            shipping_address_line="123 Lê Lợi",
            payment_method="COD",
            payment_status="PENDING",
            shipping_at=datetime.now(UTC) if shipper else None,
        )

    db.add_all(
        [
            make_order("OD-READY", "PROCESSING"),
            make_order("OD-ASSIGNED", "SHIPPING", shipper_a),
            make_order("OD-PENDING", "PENDING"),
        ]
    )
    db.commit()
    users = {
        "customer": customer,
        "shipper_a": shipper_a,
        "shipper_b": shipper_b,
        "admin": admin,
    }
    yield {"db": db, "engine": engine, "session_factory": session_factory, "users": users}
    db.close()
    engine.dispose()


@pytest.fixture
def client_for(delivery_data):
    @contextmanager
    def use(user):
        def override_db():
            yield delivery_data["db"]

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = lambda: user
        try:
            with TestClient(app) as client:
                yield client
        finally:
            app.dependency_overrides.clear()

    return use


def test_shipper_can_pickup_and_deliver_cod(delivery_data, client_for):
    shipper = delivery_data["users"]["shipper_a"]
    with client_for(shipper) as client:
        pickup = client.post("/api/v1/shipper/orders/OD-READY/pickup")
        assert pickup.status_code == 200
        assert pickup.json()["data"]["status"] == "SHIPPING"

        delivered = client.post("/api/v1/shipper/orders/OD-READY/deliver")
        assert delivered.status_code == 200
        assert delivered.json()["data"]["status"] == "DELIVERED"
        assert delivered.json()["data"]["payment_status"] == "PAID"

    order = delivery_data["db"].get(Order, "OD-READY")
    assert order.shipper_id == shipper.user_id
    assert order.shipping_at is not None
    assert order.delivered_at is not None
    assert len(order.order_logs) == 2


def test_two_shippers_cannot_pickup_same_order(delivery_data):
    barrier = Barrier(2)
    factory = delivery_data["session_factory"]
    order_id = "OD-READY"

    def attempt(shipper_id):
        session = factory()
        try:
            barrier.wait(timeout=5)
            pickup_order(session, order_id, shipper_id)
            return 200
        except AppException as error:
            return error.status_code
        finally:
            session.close()

    users = delivery_data["users"]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(
            pool.map(
                attempt,
                (users["shipper_a"].user_id, users["shipper_b"].user_id),
            )
        )

    assert sorted(results) == [200, 409]
    order = delivery_data["db"].get(Order, order_id)
    assert order.status == "SHIPPING"
    assert order.shipper_id in {users["shipper_a"].user_id, users["shipper_b"].user_id}


def test_cannot_pickup_order_that_is_already_assigned(client_for, delivery_data):
    with client_for(delivery_data["users"]["shipper_b"]) as client:
        response = client.post("/api/v1/shipper/orders/OD-ASSIGNED/pickup")
    assert response.status_code == 409


def test_shipper_cannot_deliver_another_shippers_order(client_for, delivery_data):
    with client_for(delivery_data["users"]["shipper_b"]) as client:
        response = client.post("/api/v1/shipper/orders/OD-ASSIGNED/deliver")
    assert response.status_code == 403


def test_cannot_deliver_order_before_shipping(client_for, delivery_data):
    with client_for(delivery_data["users"]["shipper_a"]) as client:
        response = client.post("/api/v1/shipper/orders/OD-READY/deliver")
    assert response.status_code == 409


def test_customer_is_forbidden_from_shipper_routes(client_for, delivery_data):
    with client_for(delivery_data["users"]["customer"]) as client:
        response = client.get("/api/v1/shipper/orders/available")
    assert response.status_code == 403


def test_admin_can_access_shipper_routes(client_for, delivery_data):
    with client_for(delivery_data["users"]["admin"]) as client:
        response = client.get("/api/v1/shipper/orders/available")
    assert response.status_code == 200


def test_lists_filter_available_and_shipper_owned_orders(client_for, delivery_data):
    with client_for(delivery_data["users"]["shipper_a"]) as client:
        available = client.get(
            "/api/v1/shipper/orders/available?search=Lê Lợi&page=1&page_size=5"
        )
        mine = client.get("/api/v1/shipper/orders/my?status=SHIPPING")

    assert available.status_code == 200
    assert [item["order_id"] for item in available.json()["data"]["items"]] == ["OD-READY"]
    assert mine.status_code == 200
    assert [item["order_id"] for item in mine.json()["data"]["items"]] == ["OD-ASSIGNED"]
