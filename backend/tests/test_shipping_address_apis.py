"""
Bộ kiểm thử tự động cho Shipping Addresses API (/api/v1/shipping-addresses).
Sử dụng SQLite in-memory để chạy độc lập, không phụ thuộc database thật.
"""

import os
import sys
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from src.app.core.database import Base, get_db
from src.app.modules.locations.model import Province, Ward
from src.app.modules.roles.model import Role
from src.app.modules.users.dep import get_current_user_id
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
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()

    user_role = Role(id=2, code="USER", name="Khách hàng")
    session.add(user_role)
    session.commit()

    user_a = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="addr_user_a",
        email="addr_a@shopapp.vn",
        name="User A",
        role_id=2,
        is_blocked=False,
    )
    user_b = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="addr_user_b",
        email="addr_b@shopapp.vn",
        name="User B",
        role_id=2,
        is_blocked=False,
    )
    session.add_all([user_a, user_b])

    province = Province(
        code="46",
        name="Thừa Thiên Huế",
        full_name="Thành phố Huế",
    )
    ward = Ward(
        code="19753",
        name="Phú Hội",
        full_name="Phường Phú Hội",
        province_code="46",
    )
    session.add_all([province, ward])
    session.commit()

    session.info["user_a"] = user_a
    session.info["user_b"] = user_b

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


from src.app.main import app


@pytest.fixture
def make_client(db_session):
    def _make(user_key: str):
        user = db_session.info[user_key]

        def override_get_db():
            yield db_session

        def override_get_current_user_id():
            return user.user_id

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user_id] = override_get_current_user_id
        return TestClient(app)

    yield _make
    app.dependency_overrides.clear()


def test_shipping_address_crud_and_default_switch(make_client):
    client_a = make_client("user_a")

    # 1. Tạo địa chỉ 1 (mặc định)
    res1 = client_a.post(
        "/api/v1/shipping-addresses",
        json={
            "recipient_name": "Nguyễn Văn A",
            "phone": "0912345678",
            "province_code": "46",
            "ward_code": "19753",
            "address_line": "123 Lê Lợi",
            "is_default": True,
        },
    )
    assert res1.status_code == 201
    addr1_id = res1.json()["data"]["id"]
    assert res1.json()["data"]["is_default"] is True

    # 2. Tạo địa chỉ 2 cũng is_default=True -> địa chỉ 1 tự bỏ mặc định
    res2 = client_a.post(
        "/api/v1/shipping-addresses",
        json={
            "recipient_name": "Nguyễn Văn A",
            "phone": "0987654321",
            "province_code": "46",
            "ward_code": "19753",
            "address_line": "456 Hùng Vương",
            "is_default": True,
        },
    )
    assert res2.status_code == 201
    addr2_id = res2.json()["data"]["id"]

    res_list = client_a.get("/api/v1/shipping-addresses")
    assert res_list.status_code == 200
    items = res_list.json()["data"]
    assert len(items) == 2
    by_id = {a["id"]: a for a in items}
    assert by_id[addr2_id]["is_default"] is True
    assert by_id[addr1_id]["is_default"] is False

    # 3. User B không được phép xem/xóa địa chỉ của User A -> 403 Forbidden
    client_b = make_client("user_b")
    assert client_b.get(f"/api/v1/shipping-addresses/{addr1_id}").status_code == 403
    assert client_b.delete(f"/api/v1/shipping-addresses/{addr1_id}").status_code == 403

    # 4. User A cập nhật và xóa địa chỉ 1
    client_a = make_client("user_a")
    res_put = client_a.put(
        f"/api/v1/shipping-addresses/{addr1_id}",
        json={
            "recipient_name": "Nguyễn Văn A Updated",
            "phone": "0912345678",
            "province_code": "46",
            "ward_code": "19753",
            "address_line": "789 Nguyễn Huệ",
            "is_default": False,
        },
    )
    assert res_put.status_code == 200
    assert res_put.json()["data"]["recipient_name"] == "Nguyễn Văn A Updated"

    assert client_a.delete(f"/api/v1/shipping-addresses/{addr1_id}").status_code == 200


def test_shipping_address_validation_error(make_client):
    client_a = make_client("user_a")
    res = client_a.post(
        "/api/v1/shipping-addresses",
        json={
            "recipient_name": "A",
            "phone": "123",
            "province_code": "46",
            "ward_code": "19753",
            "address_line": "123 Lê Lợi",
        },
    )
    assert res.status_code == 422
