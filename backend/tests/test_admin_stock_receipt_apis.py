"""
Bộ kiểm thử tự động toàn diện cho Admin Stock Receipts API (/api/v1/admin/stock-receipts)
và đồng bộ tồn kho với module Products.
Sử dụng SQLite in-memory để chạy độc lập, không phụ thuộc database thật.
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
from src.app.core.deps import get_current_user
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.products.model import Product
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
    """Khởi tạo database in-memory và seed dữ liệu sạch cho mỗi test case."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()

    admin_role = Role(id=1, code="ADMIN", name="Quản trị viên")
    user_role = Role(id=2, code="USER", name="Khách hàng")
    session.add_all([admin_role, user_role])
    session.commit()

    admin_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="admin_stock",
        email="admin_stock@shopapp.vn",
        name="Admin Kho",
        role_id=1,
        is_blocked=False,
    )
    normal_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="user_stock",
        email="user_stock@shopapp.vn",
        name="Khách Hàng",
        role_id=2,
        is_blocked=False,
    )
    session.add_all([admin_user, normal_user])
    session.commit()

    category = Category(
        category_id=1,
        category_name="Phụ kiện",
        parent_id=None,
        slug="phu-kien",
    )
    session.add(category)
    session.commit()

    p1 = Product(
        product_id=1,
        product_name="Chuột Logitech MX Master 3S",
        price=Decimal("2500000.00"),
        quantity=0,
        sold=0,
        category_id=1,
    )
    p2 = Product(
        product_id=2,
        product_name="Bàn phím Keychron K2",
        price=Decimal("1900000.00"),
        quantity=5,
        sold=0,
        category_id=1,
    )
    session.add_all([p1, p2])
    session.commit()

    session.info["admin_user"] = admin_user
    session.info["normal_user"] = normal_user

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def admin_client(db_session):
    admin_user = db_session.info["admin_user"]

    def override_get_db():
        yield db_session

    def override_get_current_user():
        return admin_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def user_client(db_session):
    normal_user = db_session.info["normal_user"]

    def override_get_db():
        yield db_session

    def override_get_current_user():
        return normal_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def anon_client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_stock_receipts_requires_admin(anon_client, user_client):
    assert anon_client.get("/api/v1/admin/stock-receipts").status_code in (401, 403)
    assert user_client.get("/api/v1/admin/stock-receipts").status_code == 403


def test_create_draft_receipt_does_not_change_stock(admin_client, db_session):
    payload = {
        "supplier_name": "Công ty Phân Phối ABC",
        "status": "DRAFT",
        "note": "Nhập thử nháp",
        "items": [
            {"product_id": 1, "quantity": 10, "import_price": 1800000},
            {"product_id": 2, "quantity": 4, "import_price": 1200000},
        ],
    }
    res = admin_client.post("/api/v1/admin/stock-receipts", json=payload)
    assert res.status_code == 201
    data = res.json()["data"]

    assert data["receipt_code"].startswith("PN-")
    assert data["status"] == "DRAFT"
    assert data["total_items"] == 2
    assert data["total_quantity"] == 14
    assert Decimal(str(data["total_amount"])) == Decimal("22800000.00")
    assert data["imported_at"] is None
    assert len(data["items"]) == 2

    db_session.expire_all()
    assert db_session.get(Product, 1).quantity == 0
    assert db_session.get(Product, 2).quantity == 5


def test_create_completed_receipt_increments_stock_immediately(
    admin_client, db_session
):
    payload = {
        "receipt_code": "PN-CUSTOM-001",
        "supplier_name": "FPT Trading",
        "status": "COMPLETED",
        "items": [
            {"product_id": 1, "quantity": 7, "import_price": 2000000},
        ],
    }
    res = admin_client.post("/api/v1/admin/stock-receipts", json=payload)
    assert res.status_code == 201
    data = res.json()["data"]

    assert data["receipt_code"] == "PN-CUSTOM-001"
    assert data["status"] == "COMPLETED"
    assert data["imported_at"] is not None
    assert data["total_quantity"] == 7
    assert Decimal(str(data["total_amount"])) == Decimal("14000000.00")

    db_session.expire_all()
    assert db_session.get(Product, 1).quantity == 7


def test_create_receipt_validation_errors(admin_client):
    res_dup = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "NCC A",
            "status": "DRAFT",
            "items": [
                {"product_id": 1, "quantity": 2, "import_price": 1000},
                {"product_id": 1, "quantity": 3, "import_price": 1000},
            ],
        },
    )
    assert res_dup.status_code == 422

    res_missing = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "NCC A",
            "status": "DRAFT",
            "items": [{"product_id": 9999, "quantity": 2, "import_price": 1000}],
        },
    )
    assert res_missing.status_code == 404

    res_qty = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "NCC A",
            "status": "DRAFT",
            "items": [{"product_id": 1, "quantity": 0, "import_price": 1000}],
        },
    )
    assert res_qty.status_code == 422


def test_list_filter_and_patch_draft_receipt(admin_client):
    r1 = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "Nhà cung cấp Alpha",
            "status": "DRAFT",
            "items": [{"product_id": 1, "quantity": 2, "import_price": 100000}],
        },
    ).json()["data"]

    admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "Nhà cung cấp Beta",
            "status": "COMPLETED",
            "items": [{"product_id": 2, "quantity": 3, "import_price": 200000}],
        },
    )

    res_list = admin_client.get(
        "/api/v1/admin/stock-receipts",
        params={"search": "Alpha", "status": "DRAFT", "page": 1, "page_size": 10},
    )
    assert res_list.status_code == 200
    body = res_list.json()["data"]
    assert body["total"] == 1
    assert body["items"][0]["receipt_id"] == r1["receipt_id"]

    res_patch = admin_client.patch(
        f"/api/v1/admin/stock-receipts/{r1['receipt_id']}",
        json={
            "supplier_name": "Alpha Updated",
            "items": [{"product_id": 2, "quantity": 5, "import_price": 300000}],
        },
    )
    assert res_patch.status_code == 200
    patched = res_patch.json()["data"]
    assert patched["supplier_name"] == "Alpha Updated"
    assert patched["total_items"] == 1
    assert patched["total_quantity"] == 5
    assert Decimal(str(patched["total_amount"])) == Decimal("1500000.00")


def test_complete_lifecycle_and_hard_lock(admin_client, db_session):
    created = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "NCC Hoàn Thành",
            "status": "DRAFT",
            "items": [
                {"product_id": 1, "quantity": 10, "import_price": 100000},
                {"product_id": 2, "quantity": 3, "import_price": 200000},
            ],
        },
    ).json()["data"]
    rid = created["receipt_id"]

    res_complete = admin_client.post(f"/api/v1/admin/stock-receipts/{rid}/complete")
    assert res_complete.status_code == 200
    completed = res_complete.json()["data"]
    assert completed["status"] == "COMPLETED"
    assert completed["imported_at"] is not None

    db_session.expire_all()
    assert db_session.get(Product, 1).quantity == 10
    assert db_session.get(Product, 2).quantity == 8

    assert (
        admin_client.patch(
            f"/api/v1/admin/stock-receipts/{rid}",
            json={"supplier_name": "Hack"},
        ).status_code
        == 400
    )
    assert (
        admin_client.post(f"/api/v1/admin/stock-receipts/{rid}/complete").status_code
        == 400
    )
    assert (
        admin_client.post(f"/api/v1/admin/stock-receipts/{rid}/cancel").status_code
        == 400
    )
    assert admin_client.delete(f"/api/v1/admin/stock-receipts/{rid}").status_code == 400


def test_cancel_and_delete_draft_or_cancelled(admin_client, db_session):
    r_draft = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "NCC Xóa Nháp",
            "status": "DRAFT",
            "items": [{"product_id": 1, "quantity": 5, "import_price": 100000}],
        },
    ).json()["data"]

    r_cancel = admin_client.post(
        "/api/v1/admin/stock-receipts",
        json={
            "supplier_name": "NCC Hủy",
            "status": "DRAFT",
            "items": [{"product_id": 1, "quantity": 5, "import_price": 100000}],
        },
    ).json()["data"]

    res_cancel = admin_client.post(
        f"/api/v1/admin/stock-receipts/{r_cancel['receipt_id']}/cancel"
    )
    assert res_cancel.status_code == 200
    assert res_cancel.json()["data"]["status"] == "CANCELLED"

    db_session.expire_all()
    assert db_session.get(Product, 1).quantity == 0

    assert (
        admin_client.delete(
            f"/api/v1/admin/stock-receipts/{r_draft['receipt_id']}"
        ).status_code
        == 200
    )
    assert (
        admin_client.delete(
            f"/api/v1/admin/stock-receipts/{r_cancel['receipt_id']}"
        ).status_code
        == 200
    )
    assert (
        admin_client.get(
            f"/api/v1/admin/stock-receipts/{r_draft['receipt_id']}"
        ).status_code
        == 404
    )


def test_create_product_always_initializes_quantity_zero(admin_client):
    res = admin_client.post(
        "/api/v1/admin/products",
        data={
            "product_name": "Sản phẩm mới từ kho",
            "category_id": "1",
            "price": "500000",
            "quantity": "999",
        },
    )
    assert res.status_code == 201
    created = res.json()["data"]
    assert created["quantity"] == 0


def test_admin_product_stock_stats_counts_all_products(admin_client):
    # DB seed ban đầu có p1 (quantity=0 -> out_of_stock) và p2 (quantity=5 -> low_stock)
    res_stats = admin_client.get("/api/v1/admin/products/stock-stats")
    assert res_stats.status_code == 200
    stats = res_stats.json()["data"]
    assert stats == {
        "total_products": 2,
        "in_stock": 0,
        "low_stock": 1,
        "out_of_stock": 1,
    }
