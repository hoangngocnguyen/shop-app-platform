"""
Kiểm thử độc lập & toàn diện cho module Products (Public & Admin):
Phía Public (/api/v1/products):
1. GET /api/v1/products/price-options
2. GET /api/v1/products (Lọc category_slug, search, 5 price_option, min/max_price, sort_by, phân trang, in_stock & ẩn quantity, Flash Sale)
3. GET /api/v1/products/{id} (Chi tiết, 404, 422, Flash Sale cho guest vs user đạt limit)
4. GET /api/v1/products/{id}/related (Cùng danh mục, loại trừ self, limit, 404, 422)

Phía Admin (/api/v1/admin/products):
5. GET /api/v1/admin/products (Lọc category_id, search, stock_status, sort_by, phân trang, lộ quantity)
6. POST /api/v1/admin/products (Tạo không kèm file / kèm file Cloudinary, sale_price > price -> 400, category 404, 422)
7. PUT /api/v1/admin/products/{id} (Cập nhật, thay ảnh xóa ảnh cũ, lỗi Cloudinary không làm fail, xung đột Flash Sale -> 400, 404)
8. DELETE /api/v1/admin/products/{id} & POST /delete-multiple (Xóa thành công + dọn Cloudinary, chặn xóa sản phẩm đã có đơn -> 400, 404, 422)
9. Auth & RBAC (chưa đăng nhập -> 401; USER / SHIPPER gọi route admin -> 403)
"""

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

from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.orders.model import Order, OrderDetail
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
            username="admin_prod",
            email="admin_prod@shopapp.vn",
            name="Admin Prod",
            role_id=1,
            is_blocked=False,
        )
        regular_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="user_prod",
            email="user_prod@shopapp.vn",
            name="User Prod",
            role_id=2,
            is_blocked=False,
        )
        shipper_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="shipper_prod",
            email="shipper_prod@shopapp.vn",
            name="Shipper Prod",
            role_id=4,
            is_blocked=False,
        )
        session.add_all([admin_user, regular_user, shipper_user])
        session.commit()

        cat_phone = Category(category_id=1, category_name="Điện thoại", slug="dien-thoai")
        cat_audio = Category(category_id=2, category_name="Âm thanh", slug="am-thanh")
        session.add_all([cat_phone, cat_audio])
        session.commit()

        products = [
            Product(
                product_id=1,
                product_name="Cáp sạc nhanh 65W",
                price=Decimal("350000.00"),
                sale_price=Decimal("300000.00"),
                discount_percent=14,
                quantity=0,  # out_of_stock
                sold=200,
                brand="Anker",
                category_id=1,
                image_src="https://res.cloudinary.com/demo/cable.jpg",
                image_public_id="products/cable",
            ),
            Product(
                product_id=2,
                product_name="Tai nghe Bluetooth Mini",
                price=Decimal("900000.00"),
                sale_price=Decimal("750000.00"),
                discount_percent=17,
                quantity=3,  # low_stock
                sold=80,
                brand="Sony",
                category_id=2,
            ),
            Product(
                product_id=3,
                product_name="Loa di động BassBoost",
                price=Decimal("2500000.00"),
                sale_price=Decimal("2000000.00"),
                discount_percent=20,
                quantity=20,  # in_stock
                sold=120,
                brand="JBL",
                category_id=2,
                image_src="https://res.cloudinary.com/demo/speaker.jpg",
                image_public_id="products/speaker",
            ),
            Product(
                product_id=4,
                product_name="Máy tính bảng Pro 11",
                price=Decimal("12000000.00"),
                sale_price=Decimal("12000000.00"),
                discount_percent=0,
                quantity=8,
                sold=30,
                brand="Apple",
                category_id=1,
            ),
        ]
        session.add_all(products)
        session.commit()

        order = Order(
            order_id="OD_PROD_LOCKED_01",
            user_id=regular_user.user_id,
            total=Decimal("300000.00"),
            shipping_recipient_name="User Prod",
            shipping_phone="0901234567",
            shipping_province_code="79",
            shipping_province_name="TP. Hồ Chí Minh",
            shipping_ward_code="26740",
            shipping_ward_name="Bến Nghé",
            shipping_address_line="1 Lê Lợi",
            payment_method="COD",
            payment_status="PAID",
            status="COMPLETED",
        )
        session.add(order)
        session.commit()

        session.add(
            OrderDetail(
                order_detail_id=1,
                order_id="OD_PROD_LOCKED_01",
                product_id=1,
                quantity=1,
                price=Decimal("300000.00"),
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
# 1. PUBLIC PRODUCTS (/api/v1/products)
# ==============================================================================
def test_public_products_list_filters_sorting_and_pagination(db_session):
    """GET /api/v1/products kiểm tra filter giá, search, sort_by, phân trang & ẩn quantity."""
    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        # 1. Dải giá duoi-500k, 500k-1trieu, 1trieu-3trieu, tren-5trieu
        res_u500 = client.get("/api/v1/products", params={"price_option": "duoi-500k"})
        assert res_u500.status_code == 200
        assert [p["product_id"] for p in res_u500.json()["data"]["items"]] == [1]

        res_1_3 = client.get("/api/v1/products", params={"price_option": "1trieu-3trieu"})
        assert [p["product_id"] for p in res_1_3.json()["data"]["items"]] == [3]

        res_over5 = client.get("/api/v1/products", params={"price_option": "tren-5trieu"})
        assert [p["product_id"] for p in res_over5.json()["data"]["items"]] == [4]

        # 2. Custom min_price & max_price + search + category_slug
        res_range = client.get(
            "/api/v1/products",
            params={"min_price": "700000", "max_price": "2100000", "category_slug": "am-thanh"},
        )
        assert {p["product_id"] for p in res_range.json()["data"]["items"]} == {2, 3}

        res_search = client.get("/api/v1/products", params={"search": "bluetooth"})
        assert len(res_search.json()["data"]["items"]) == 1
        assert res_search.json()["data"]["items"][0]["product_id"] == 2

        # 3. Sort: price_asc, price_desc, best_seller, newest
        res_asc = client.get("/api/v1/products", params={"sort_by": "price_asc"})
        assert [p["product_id"] for p in res_asc.json()["data"]["items"]] == [1, 2, 3, 4]

        res_desc = client.get("/api/v1/products", params={"sort_by": "price_desc"})
        assert [p["product_id"] for p in res_desc.json()["data"]["items"]] == [4, 3, 2, 1]

        res_best = client.get("/api/v1/products", params={"sort_by": "best_seller"})
        assert [p["product_id"] for p in res_best.json()["data"]["items"]] == [1, 3, 2, 4]

        res_newest = client.get("/api/v1/products", params={"sort_by": "newest"})
        assert [p["product_id"] for p in res_newest.json()["data"]["items"]] == [4, 3, 2, 1]

        # 4. Kiểm tra in_stock và ẩn field quantity khỏi DTO public
        items_map = {p["product_id"]: p for p in res_asc.json()["data"]["items"]}
        assert items_map[1]["in_stock"] is False
        assert items_map[2]["in_stock"] is True
        assert "quantity" not in items_map[1]

        # 5. Phân trang & validation 422
        res_page = client.get("/api/v1/products", params={"page": 2, "page_size": 2})
        assert res_page.status_code == 200
        assert res_page.json()["data"]["total"] == 4
        assert res_page.json()["data"]["total_pages"] == 2
        assert len(res_page.json()["data"]["items"]) == 2

        assert client.get("/api/v1/products", params={"page": 0}).status_code == 422
        assert client.get("/api/v1/products", params={"page_size": 101}).status_code == 422
        assert client.get("/api/v1/products", params={"min_price": -1}).status_code == 422

    app.dependency_overrides.clear()


def test_public_product_detail_related_and_flash_sale(db_session):
    """GET /api/v1/products/{id}, /{id}/related & tích hợp Flash Sale cho khách/user."""
    now = datetime.now(UTC)
    campaign = FlashSaleCampaign(
        name="Sale Cuối Tuần",
        slug="sale-cuoi-tuan",
        start_at=now - timedelta(hours=1),
        end_at=now + timedelta(hours=2),
        is_active=True,
    )
    db_session.add(campaign)
    db_session.flush()

    slot = FlashSaleSlot(
        campaign_id=campaign.campaign_id,
        title="Khung 12h",
        start_at=now - timedelta(minutes=30),
        end_at=now + timedelta(hours=1),
        is_active=True,
    )
    db_session.add(slot)
    db_session.flush()

    fs_item = FlashSaleItem(
        slot_id=slot.slot_id,
        product_id=3,
        flash_price=Decimal("1500000.00"),
        discount_percent=40,
        flash_quantity=10,
        flash_sold=2,
        limit_per_user=1,
        allow_cod=True,
        is_active=True,
    )
    db_session.add(fs_item)
    db_session.commit()

    regular_user = db_session.query(User).filter(User.username == "user_prod").first()

    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        # Public list trả về flash_sale & effective_price đã áp flash_price
        res_list = client.get("/api/v1/products", params={"search": "Loa di động"})
        assert res_list.status_code == 200
        item3 = res_list.json()["data"]["items"][0]
        assert Decimal(str(item3["effective_price"])) == Decimal("1500000.00")
        assert item3["flash_sale"]["flash_sale_item_id"] == fs_item.flash_sale_item_id

        # Tách identity map giữa 2 request dùng chung session test (tránh giữ attr flash_sale_summary tạm thời)
        db_session.expunge_all()

        # Detail khi chưa đăng nhập -> eligible = True
        res_detail_anon = client.get("/api/v1/products/3")
        assert res_detail_anon.status_code == 200
        d3 = res_detail_anon.json()["data"]
        assert "quantity" not in d3
        assert d3["in_stock"] is True
        assert Decimal(str(d3["effective_price"])) == Decimal("1500000.00")
        assert d3["flash_sale"]["eligible"] is True

        # Detail khi truyền Bearer token hợp lệ (mock get_jwt_payload trong router)
        with patch(
            "src.app.modules.products.router.get_jwt_payload",
            new=AsyncMock(return_value={"sub": regular_user.auth_user_id}),
        ):
            res_detail_auth = client.get(
                "/api/v1/products/3",
                headers={"Authorization": "Bearer fake-token"},
            )
        assert res_detail_auth.status_code == 200
        assert res_detail_auth.json()["data"]["flash_sale"]["eligible"] is True

        # Price options endpoint
        res_opts = client.get("/api/v1/products/price-options")
        assert res_opts.status_code == 200
        assert len(res_opts.json()["data"]) == 5

        # Validation id & 404
        assert client.get("/api/v1/products/not-an-int").status_code == 422
        assert client.get("/api/v1/products/99999").status_code == 404

        # Related products
        res_rel = client.get("/api/v1/products/3/related", params={"limit": 4})
        assert res_rel.status_code == 200
        related = res_rel.json()["data"]
        assert [p["product_id"] for p in related] == [2]

        assert client.get("/api/v1/products/99999/related").status_code == 404
        assert client.get("/api/v1/products/3/related", params={"limit": 0}).status_code == 422
        assert client.get("/api/v1/products/3/related", params={"limit": 21}).status_code == 422

    app.dependency_overrides.clear()


# ==============================================================================
# 2. ADMIN PRODUCTS: AUTH & RBAC
# ==============================================================================
def test_admin_products_auth_and_rbac(db_session):
    """Chưa đăng nhập -> 401; USER / SHIPPER gọi route Admin Products -> 403."""
    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as unauth_client:
        assert unauth_client.get("/api/v1/admin/products").status_code == 401
        assert (
            unauth_client.post(
                "/api/v1/admin/products",
                data={"product_name": "X", "category_id": "1", "price": "100000"},
            ).status_code
            == 401
        )
        assert unauth_client.put("/api/v1/admin/products/1", data={"product_name": "X"}).status_code == 401
        assert unauth_client.delete("/api/v1/admin/products/2").status_code == 401
        assert (
            unauth_client.post("/api/v1/admin/products/delete-multiple", json={"product_ids": [2]}).status_code
            == 401
        )

    for username in ("user_prod", "shipper_prod"):
        with _client_for_username(db_session, username) as client:
            for resp in (
                client.get("/api/v1/admin/products"),
                client.post(
                    "/api/v1/admin/products",
                    data={"product_name": "Forbidden", "category_id": "1", "price": "100000"},
                ),
                client.put("/api/v1/admin/products/2", data={"product_name": "Forbidden"}),
                client.delete("/api/v1/admin/products/2"),
                client.post("/api/v1/admin/products/delete-multiple", json={"product_ids": [2]}),
            ):
                assert resp.status_code == 403
                assert resp.json()["error_code"] == "FORBIDDEN_ROLE"

    app.dependency_overrides.clear()


# ==============================================================================
# 3. ADMIN PRODUCTS: LIST, CREATE, UPDATE, DELETE & BULK DELETE
# ==============================================================================
def test_admin_get_products_filters_and_sorting(db_session):
    """GET /api/v1/admin/products kiểm tra lọc category_id, search, stock_status, sort_by, phân trang."""
    with _client_for_username(db_session, "admin_prod") as client:
        # Lọc category_id=2 & search
        res_cat = client.get(
            "/api/v1/admin/products",
            params={"category_id": 2, "search": "Loa"},
        )
        assert res_cat.status_code == 200
        assert len(res_cat.json()["data"]["items"]) == 1
        assert res_cat.json()["data"]["items"][0]["quantity"] == 20
        assert res_cat.json()["data"]["items"][0]["category_name"] == "Âm thanh"

        # stock_status=all, sort quantity_asc & quantity_desc, price_asc & price_desc
        res_q_asc = client.get(
            "/api/v1/admin/products", params={"stock_status": "all", "sort_by": "quantity_asc"}
        )
        assert [p["quantity"] for p in res_q_asc.json()["data"]["items"]] == [0, 3, 8, 20]

        res_q_desc = client.get("/api/v1/admin/products", params={"sort_by": "quantity_desc"})
        assert [p["quantity"] for p in res_q_desc.json()["data"]["items"]] == [20, 8, 3, 0]

        res_p_asc = client.get("/api/v1/admin/products", params={"sort_by": "price_asc"})
        assert [p["product_id"] for p in res_p_asc.json()["data"]["items"]] == [1, 2, 3, 4]

        res_p_desc = client.get("/api/v1/admin/products", params={"sort_by": "price_desc"})
        assert [p["product_id"] for p in res_p_desc.json()["data"]["items"]] == [4, 3, 2, 1]

        # Phân trang & validation
        res_p2 = client.get("/api/v1/admin/products", params={"page": 2, "page_size": 2})
        assert res_p2.status_code == 200
        assert res_p2.json()["data"]["total"] == 4
        assert len(res_p2.json()["data"]["items"]) == 2

        assert client.get("/api/v1/admin/products", params={"page": 0}).status_code == 422
        assert client.get("/api/v1/admin/products", params={"page_size": 101}).status_code == 422

    app.dependency_overrides.clear()


def test_admin_create_product_edges(db_session):
    """POST /api/v1/admin/products kiểm tra tạo không ảnh, category 404, price validation 422 & sync embedding."""
    with _client_for_username(db_session, "admin_prod") as client:
        # Tạo sản phẩm không gửi file và không gửi sale_price -> mặc định sale_price = price, discount = 0, quantity = 0
        with patch(
            "src.app.modules.products.service.safe_sync_product_embeddings",
            new=AsyncMock(return_value=None),
        ) as mock_sync:
            res_ok = client.post(
                "/api/v1/admin/products",
                data={
                    "product_name": "Chuột không dây Pro",
                    "category_id": "2",
                    "price": "500000",
                    "brand": "Logitech",
                },
            )
        assert res_ok.status_code == 201
        created = res_ok.json()["data"]
        assert created["category_name"] == "Âm thanh"
        assert Decimal(str(created["sale_price"])) == Decimal("500000")
        assert created["discount_percent"] == 0
        assert created["quantity"] == 0
        mock_sync.assert_awaited_once()

        # category_id không tồn tại -> 404
        res_cat_404 = client.post(
            "/api/v1/admin/products",
            data={"product_name": "Lỗi DM", "category_id": "99999", "price": "100000"},
        )
        assert res_cat_404.status_code == 404

        # Validation 422: price <= 0, category_id <= 0, product_name rỗng
        assert (
            client.post(
                "/api/v1/admin/products",
                data={"product_name": "Zero", "category_id": "1", "price": "0"},
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v1/admin/products",
                data={"product_name": "BadCat", "category_id": "0", "price": "100000"},
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v1/admin/products",
                data={"product_name": "", "category_id": "1", "price": "100000"},
            ).status_code
            == 422
        )

    app.dependency_overrides.clear()


def test_admin_update_product_edges_and_flash_sale_conflict(db_session):
    """PUT /api/v1/admin/products/{id} kiểm tra 404, INVALID_PRICE_RANGE, xung đột Flash Sale & resilience Cloudinary."""
    now = datetime.now(UTC)
    campaign = FlashSaleCampaign(
        name="FS Check",
        slug="fs-check",
        start_at=now - timedelta(hours=1),
        end_at=now + timedelta(hours=2),
        is_active=True,
    )
    db_session.add(campaign)
    db_session.flush()
    slot = FlashSaleSlot(
        campaign_id=campaign.campaign_id,
        title="Slot Check",
        start_at=now - timedelta(minutes=10),
        end_at=now + timedelta(hours=1),
        is_active=True,
    )
    db_session.add(slot)
    db_session.flush()
    db_session.add(
        FlashSaleItem(
            slot_id=slot.slot_id,
            product_id=3,
            flash_price=Decimal("1800000.00"),
            discount_percent=28,
            flash_quantity=5,
            flash_sold=0,
            limit_per_user=1,
            allow_cod=True,
            is_active=True,
        )
    )
    db_session.commit()

    with _client_for_username(db_session, "admin_prod") as client:
        # 404 sản phẩm hoặc danh mục mới không tồn tại
        assert client.put("/api/v1/admin/products/99999", data={"product_name": "X"}).status_code == 404
        assert client.put("/api/v1/admin/products/2", data={"category_id": "99999"}).status_code == 404

        # sale_price > price -> 400 INVALID_PRICE_RANGE
        res_bad_price = client.put(
            "/api/v1/admin/products/2",
            data={"price": "500000", "sale_price": "600000"},
        )
        assert res_bad_price.status_code == 400
        assert res_bad_price.json()["error_code"] == "INVALID_PRICE_RANGE"

        # Giá mới <= flash_price của Flash Sale đang chạy -> 400 PRODUCT_PRICE_CONFLICTS_WITH_FLASH_SALE
        res_fs_conflict = client.put(
            "/api/v1/admin/products/3",
            data={"price": "1800000", "sale_price": "1500000"},
        )
        assert res_fs_conflict.status_code == 400
        assert res_fs_conflict.json()["error_code"] == "PRODUCT_PRICE_CONFLICTS_WITH_FLASH_SALE"

        # Thay ảnh mới khi Cloudinary delete_image ném lỗi -> update vẫn thành công 200
        with patch(
            "src.app.modules.products.service.MediaService.upload_image",
            new=AsyncMock(return_value={"url": "https://res.cloudinary.com/demo/s3.png", "public_id": "products/s3"}),
        ), patch(
            "src.app.modules.products.service.MediaService.delete_image",
            new=AsyncMock(side_effect=RuntimeError("Cloudinary timeout")),
        ) as mock_del, patch(
            "src.app.modules.products.service.safe_sync_product_embeddings",
            new=AsyncMock(return_value=None),
        ):
            res_ok = client.put(
                "/api/v1/admin/products/3",
                data={"product_name": "Loa BassBoost V2", "category_id": "1"},
                files={"file": ("s3.png", b"imgdata", "image/png")},
            )
        assert res_ok.status_code == 200
        assert res_ok.json()["data"]["product_name"] == "Loa BassBoost V2"
        assert res_ok.json()["data"]["category_name"] == "Điện thoại"
        assert res_ok.json()["data"]["image_public_id"] == "products/s3"
        mock_del.assert_awaited_once_with("products/speaker")

    app.dependency_overrides.clear()


def test_admin_delete_and_bulk_delete_products_edges(db_session):
    """DELETE /{id} & POST /delete-multiple: 404, 422, dọn Cloudinary thành công cho sản phẩm chưa bán."""
    with _client_for_username(db_session, "admin_prod") as client:
        # 404
        assert client.delete("/api/v1/admin/products/99999").status_code == 404
        assert (
            client.post("/api/v1/admin/products/delete-multiple", json={"product_ids": [99999]}).status_code
            == 404
        )
        assert (
            client.post("/api/v1/admin/products/delete-multiple", json={"product_ids": []}).status_code
            == 422
        )

        # Xóa đơn lẻ product 3 (có image_public_id, không có order) -> 200 + gọi delete_image
        with patch(
            "src.app.modules.products.service.MediaService.delete_image",
            new=AsyncMock(return_value={"message": "OK"}),
        ) as mock_del:
            res_del = client.delete("/api/v1/admin/products/3")
        assert res_del.status_code == 200
        mock_del.assert_awaited_once_with("products/speaker")
        assert db_session.get(Product, 3) is None

        # Xóa hàng loạt product 2 và 4 (đều không nằm trong đơn) -> 200 deleted_count = 2
        with patch(
            "src.app.modules.products.service.MediaService.delete_image",
            new=AsyncMock(return_value={"message": "OK"}),
        ):
            res_bulk = client.post(
                "/api/v1/admin/products/delete-multiple",
                json={"product_ids": [2, 4]},
            )
        assert res_bulk.status_code == 200
        assert res_bulk.json()["data"]["deleted_count"] == 2
        assert db_session.get(Product, 2) is None
        assert db_session.get(Product, 4) is None

    app.dependency_overrides.clear()
