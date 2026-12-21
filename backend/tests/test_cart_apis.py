"""
Bộ kiểm thử tự động cho Cart APIs (/api/v1/cart).
Bao gồm: GET /cart, POST /cart/items, PATCH /cart/items/{id},
DELETE /cart/items/{id}, DELETE /cart/items (xóa nhiều), POST /cart/sync.
Sử dụng SQLite in-memory để chạy độc lập.
"""

import os
import sys
import uuid
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from src.app.core.database import Base, get_db
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.products.model import Product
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

    user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="cart_user",
        email="cart_user@shopapp.vn",
        name="Cart User",
        role_id=2,
        is_blocked=False,
    )
    session.add(user)

    cat = Category(
        category_id=1,
        category_name="Phụ kiện",
        parent_id=None,
        slug="phu-kien",
    )
    session.add(cat)
    session.commit()

    p1 = Product(
        product_id=1,
        product_name="Chuột không dây",
        price=Decimal("300000.00"),
        sale_price=Decimal("250000.00"),
        quantity=10,
        sold=0,
        category_id=1,
    )
    p2 = Product(
        product_id=2,
        product_name="Bàn phím cơ",
        price=Decimal("1000000.00"),
        quantity=5,
        sold=0,
        category_id=1,
    )
    p_out = Product(
        product_id=3,
        product_name="Sản phẩm hết hàng",
        price=Decimal("500000.00"),
        quantity=0,
        sold=0,
        category_id=1,
    )
    session.add_all([p1, p2, p_out])
    session.commit()

    session.info["user_id"] = user.user_id

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def cart_client(db_session):
    uid = db_session.info["user_id"]

    def override_get_db():
        yield db_session

    def override_get_current_user_id():
        return uid

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user_id] = override_get_current_user_id
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_cart_crud_and_stock_validation(cart_client):
    # 1. Lấy giỏ hàng ban đầu (trống)
    res_empty = cart_client.get("/api/v1/cart")
    assert res_empty.status_code == 200
    assert res_empty.json()["data"]["items"] == []

    # 2. Thêm sản phẩm 1 (SL=2) & sản phẩm 2 (SL=1)
    res_add1 = cart_client.post(
        "/api/v1/cart/items", json={"product_id": 1, "quantity": 2}
    )
    assert res_add1.status_code == 200
    res_add2 = cart_client.post(
        "/api/v1/cart/items", json={"product_id": 2, "quantity": 1}
    )
    assert res_add2.status_code == 200
    items = res_add2.json()["data"]["items"]
    assert len(items) == 2

    item1_id = next(i["cart_item_id"] for i in items if i["product_id"] == 1)

    # 3. Thêm sản phẩm hết hàng -> lỗi 400
    res_oos = cart_client.post(
        "/api/v1/cart/items", json={"product_id": 3, "quantity": 1}
    )
    assert res_oos.status_code == 400

    # 4. Cập nhật số lượng item 1 lên 4
    res_patch = cart_client.patch(
        f"/api/v1/cart/items/{item1_id}", json={"quantity": 4}
    )
    assert res_patch.status_code == 200
    updated_item1 = next(
        i for i in res_patch.json()["data"]["items"] if i["product_id"] == 1
    )
    assert updated_item1["quantity"] == 4

    # 5. Xóa đơn lẻ item 1
    res_del_one = cart_client.delete(f"/api/v1/cart/items/{item1_id}")
    assert res_del_one.status_code == 200
    assert len(res_del_one.json()["data"]["items"]) == 1

    # 6. Xóa nhiều item còn lại
    remaining_id = res_del_one.json()["data"]["items"][0]["cart_item_id"]
    res_del_multi = cart_client.request(
        "DELETE", "/api/v1/cart/items", json={"cart_item_ids": [remaining_id]}
    )
    assert res_del_multi.status_code == 200
    assert res_del_multi.json()["data"]["items"] == []


def test_sync_cart_after_login(cart_client):
    res_sync = cart_client.post(
        "/api/v1/cart/sync",
        json={
            "items": [
                {"product_id": 1, "quantity": 3},
                {"product_id": 2, "quantity": 2},
            ]
        },
    )
    assert res_sync.status_code == 200
    items = res_sync.json()["data"]["items"]
    assert len(items) == 2
    qty_map = {i["product_id"]: i["quantity"] for i in items}
    assert qty_map == {1: 3, 2: 2}
