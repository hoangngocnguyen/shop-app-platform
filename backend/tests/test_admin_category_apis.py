"""
Kiểm thử độc lập & toàn diện cho module Admin Categories (src/app/modules/categories/admin_router.py):
1. GET /api/v1/admin/categories (Phân trang, tìm kiếm, sắp xếp id_desc/name_asc/name_desc, product_count)
2. POST /api/v1/admin/categories (Tạo mới danh mục gốc/con, auto slug tiếng Việt, trùng lặp -> 400, parent 404, validation 422)
3. PUT /api/v1/admin/categories/{category_id} (Cập nhật tên/slug/parent_id, tự tham chiếu -> 400, trùng -> 400, 404, sync embedding)
4. DELETE /api/v1/admin/categories/{category_id} (Xóa đơn lẻ, chặn xóa khi có sản phẩm hoặc danh mục con, 404)
5. POST /api/v1/admin/categories/delete-multiple (Xóa hàng loạt, rollback khi vướng sản phẩm/danh mục con, 404, 422)
6. Auth & RBAC (chưa đăng nhập -> 401; USER / SHIPPER gọi route admin -> 403)
"""

import os
import sys
import uuid
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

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
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()
    try:
        admin_role = Role(id=1, code="ADMIN", name="Quản trị viên")
        user_role = Role(id=2, code="USER", name="Khách hàng")
        shipper_role = Role(id=4, code="SHIPPER", name="Shipper")
        session.add_all([admin_role, user_role, shipper_role])
        session.commit()

        admin_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="admin_cat",
            email="admin_cat@shopapp.vn",
            name="Admin Cat",
            role_id=1,
            is_blocked=False,
        )
        regular_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="user_cat",
            email="user_cat@shopapp.vn",
            name="User Cat",
            role_id=2,
            is_blocked=False,
        )
        shipper_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="shipper_cat",
            email="shipper_cat@shopapp.vn",
            name="Shipper Cat",
            role_id=4,
            is_blocked=False,
        )
        session.add_all([admin_user, regular_user, shipper_user])
        session.commit()

        cat_parent = Category(
            category_id=1,
            category_name="Điện thoại",
            parent_id=None,
            slug="dien-thoai",
        )
        cat_child = Category(
            category_id=2,
            category_name="Android",
            parent_id=1,
            slug="android",
        )
        cat_leaf = Category(
            category_id=3,
            category_name="Bàn phím",
            parent_id=None,
            slug="ban-phim",
        )
        session.add_all([cat_parent, cat_child, cat_leaf])
        session.commit()

        session.add(
            Product(
                product_id=1,
                product_name="Galaxy S24",
                price=Decimal("20000000.00"),
                quantity=10,
                sold=5,
                category_id=2,
            )
        )
        session.commit()

        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


def _client_for_username(db_session, username: str) -> TestClient:
    def override_get_db():
        yield db_session

    user = db_session.query(User).filter(User.username == username).first()
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: user
    return TestClient(app)


# ==============================================================================
# 1. AUTHENTICATION & RBAC
# ==============================================================================
def test_admin_categories_auth_and_rbac(db_session):
    """Chưa đăng nhập -> 401; USER / SHIPPER gọi route Admin Categories -> 403."""
    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as unauth_client:
        assert unauth_client.get("/api/v1/admin/categories").status_code == 401
        assert unauth_client.post("/api/v1/admin/categories", json={"category_name": "Test"}).status_code == 401
        assert unauth_client.put("/api/v1/admin/categories/1", json={"category_name": "Test"}).status_code == 401
        assert unauth_client.delete("/api/v1/admin/categories/3").status_code == 401
        assert (
            unauth_client.post("/api/v1/admin/categories/delete-multiple", json={"category_ids": [3]}).status_code
            == 401
        )

    for username in ("user_cat", "shipper_cat"):
        with _client_for_username(db_session, username) as client:
            for resp in (
                client.get("/api/v1/admin/categories"),
                client.post("/api/v1/admin/categories", json={"category_name": "Forbidden"}),
                client.put("/api/v1/admin/categories/1", json={"category_name": "Forbidden"}),
                client.delete("/api/v1/admin/categories/3"),
                client.post("/api/v1/admin/categories/delete-multiple", json={"category_ids": [3]}),
            ):
                assert resp.status_code == 403
                assert resp.json()["error_code"] == "FORBIDDEN_ROLE"

    app.dependency_overrides.clear()


# ==============================================================================
# 2. LIST, SEARCH, SORT & PAGINATION
# ==============================================================================
def test_admin_get_categories_search_sort_and_pagination(db_session):
    """GET /api/v1/admin/categories kiểm tra search, sort_by, phân trang và product_count."""
    with _client_for_username(db_session, "admin_cat") as client:
        # Mặc định sort id_desc
        res_desc = client.get("/api/v1/admin/categories", params={"page": 1, "page_size": 2})
        assert res_desc.status_code == 200
        body = res_desc.json()["data"]
        assert body["total"] == 3
        assert body["total_pages"] == 2
        assert [c["category_id"] for c in body["items"]] == [3, 2]
        assert [c["parent_name"] for c in body["items"]] == [None, "Điện thoại"]

        # Trang 2
        res_p2 = client.get("/api/v1/admin/categories", params={"page": 2, "page_size": 2})
        assert res_p2.status_code == 200
        assert [c["category_id"] for c in res_p2.json()["data"]["items"]] == [1]

        # Sắp xếp name_asc & name_desc
        res_name_asc = client.get("/api/v1/admin/categories", params={"sort_by": "name_asc"})
        names_asc = [c["category_name"] for c in res_name_asc.json()["data"]["items"]]
        assert names_asc == sorted(names_asc)

        res_name_desc = client.get("/api/v1/admin/categories", params={"sort_by": "name_desc"})
        names_desc = [c["category_name"] for c in res_name_desc.json()["data"]["items"]]
        assert names_desc == sorted(names_desc, reverse=True)

        # Tìm kiếm theo tên
        res_search = client.get("/api/v1/admin/categories", params={"search": "Android"})
        assert res_search.status_code == 200
        items = res_search.json()["data"]["items"]
        assert len(items) == 1
        assert items[0]["product_count"] == 1
        assert items[0]["parent_name"] == "Điện thoại"

        # Validation lỗi phân trang -> 422
        assert client.get("/api/v1/admin/categories", params={"page": 0}).status_code == 422
        assert client.get("/api/v1/admin/categories", params={"page_size": 101}).status_code == 422

    app.dependency_overrides.clear()


# ==============================================================================
# 3. CREATE & UPDATE
# ==============================================================================
def test_admin_create_category_edges(db_session):
    """POST /api/v1/admin/categories kiểm tra tạo danh mục con, slug tiếng Việt, trùng lặp, parent 404, 422."""
    with _client_for_username(db_session, "admin_cat") as client:
        # Tạo danh mục con hợp lệ
        res_child = client.post(
            "/api/v1/admin/categories",
            json={"category_name": "Máy tính bảng Đọc sách", "parent_id": 1},
        )
        assert res_child.status_code == 201
        child_data = res_child.json()["data"]
        assert child_data["parent_id"] == 1
        assert child_data["slug"] == "may-tinh-bang-doc-sach"

        # Trùng slug (khác viết hoa/thường) -> 400 DUPLICATE_ENTRY
        res_dup_slug = client.post(
            "/api/v1/admin/categories",
            json={"category_name": "điện thoại"},
        )
        assert res_dup_slug.status_code == 400
        assert res_dup_slug.json()["error_code"] == "DUPLICATE_ENTRY"

        # parent_id không tồn tại -> 404
        res_parent_404 = client.post(
            "/api/v1/admin/categories",
            json={"category_name": "Phụ kiện mới", "parent_id": 99999},
        )
        assert res_parent_404.status_code == 404
        assert res_parent_404.json()["error_code"] == "NOT_FOUND"

        # Validation: tên rỗng / thiếu field -> 422
        assert client.post("/api/v1/admin/categories", json={"category_name": ""}).status_code == 422
        assert client.post("/api/v1/admin/categories", json={}).status_code == 422

    app.dependency_overrides.clear()


def test_admin_update_category_edges(db_session):
    """PUT /api/v1/admin/categories/{id} kiểm tra 404, self-parent 400, trùng tên khác 400, giữ nguyên tên & sync embedding."""
    with _client_for_username(db_session, "admin_cat") as client:
        # 404 khi category không tồn tại
        assert (
            client.put("/api/v1/admin/categories/99999", json={"category_name": "New"}).status_code
            == 404
        )

        # Self-parent -> 400 INVALID_PARENT_ID
        res_self = client.put("/api/v1/admin/categories/3", json={"parent_id": 3})
        assert res_self.status_code == 400
        assert res_self.json()["error_code"] == "INVALID_PARENT_ID"

        # parent_id không tồn tại -> 404
        assert client.put("/api/v1/admin/categories/3", json={"parent_id": 99999}).status_code == 404

        # Trùng tên/slug với danh mục khác -> 400 DUPLICATE_ENTRY
        res_dup = client.put("/api/v1/admin/categories/3", json={"category_name": "Android"})
        assert res_dup.status_code == 400
        assert res_dup.json()["error_code"] == "DUPLICATE_ENTRY"

        # Giữ nguyên tên chính mình + đổi parent_id -> 200 (không bị tự trùng)
        res_same_name = client.put(
            "/api/v1/admin/categories/3",
            json={"category_name": "Bàn phím", "parent_id": 1},
        )
        assert res_same_name.status_code == 200
        assert res_same_name.json()["data"]["parent_id"] == 1
        cleared = client.put("/api/v1/admin/categories/3", json={"parent_id": None})
        assert cleared.json()["data"]["parent_id"] is None

        # Đổi tên danh mục kích hoạt safe_sync_category_product_embeddings
        with patch(
            "src.app.modules.chat.vector_store.safe_sync_category_product_embeddings",
            new=AsyncMock(return_value={"synced": 1}),
        ) as mock_sync:
            res_rename = client.put(
                "/api/v1/admin/categories/2",
                json={"category_name": "Điện thoại Android"},
            )
        assert res_rename.status_code == 200
        assert res_rename.json()["data"]["parent_id"] == 1
        assert res_rename.json()["data"]["slug"] == "dien-thoai-android"
        mock_sync.assert_awaited_once()

    app.dependency_overrides.clear()


# ==============================================================================
# 4. DELETE & BULK DELETE
# ==============================================================================
def test_admin_delete_and_bulk_delete_categories_edges(db_session):
    """Kiểm tra xóa đơn lẻ & hàng loạt: 404, chặn có sản phẩm, chặn có danh mục con & rollback."""
    with _client_for_username(db_session, "admin_cat") as client:
        # Xóa ID không tồn tại -> 404
        assert client.delete("/api/v1/admin/categories/99999").status_code == 404

        # Danh mục 1 có danh mục con (cat_child id=2) -> 400 CATEGORY_HAS_CHILDREN
        res_has_child = client.delete("/api/v1/admin/categories/1")
        assert res_has_child.status_code == 400
        assert res_has_child.json()["error_code"] == "CATEGORY_HAS_CHILDREN"

        # Danh mục 2 có sản phẩm -> 400 CATEGORY_HAS_PRODUCTS
        res_has_prod = client.delete("/api/v1/admin/categories/2")
        assert res_has_prod.status_code == 400
        assert res_has_prod.json()["error_code"] == "CATEGORY_HAS_PRODUCTS"

        # Bulk delete: mảng rỗng -> 422
        assert (
            client.post("/api/v1/admin/categories/delete-multiple", json={"category_ids": []}).status_code
            == 422
        )

        # Bulk delete: không tìm thấy ID nào -> 404
        assert (
            client.post(
                "/api/v1/admin/categories/delete-multiple", json={"category_ids": [8888, 9999]}
            ).status_code
            == 404
        )

        # Bulk delete chứa cat 1 (có con) và cat 3 (rỗng) -> 400 CATEGORY_HAS_CHILDREN & cat 3 vẫn còn
        res_bulk_child = client.post(
            "/api/v1/admin/categories/delete-multiple", json={"category_ids": [3, 1]}
        )
        assert res_bulk_child.status_code == 400
        assert res_bulk_child.json()["error_code"] == "CATEGORY_HAS_CHILDREN"
        assert db_session.get(Category, 3) is not None

        # Xóa thành công cat 3
        res_del_ok = client.delete("/api/v1/admin/categories/3")
        assert res_del_ok.status_code == 200
        assert res_del_ok.json()["data"]["deleted_id"] == 3
        assert db_session.get(Category, 3) is None

    app.dependency_overrides.clear()
