"""
Kiểm thử toàn diện cho module Banners (src/app/modules/banners):
1. POST /api/v1/admin/banners/upload (Upload ảnh banner qua MediaService)
2. GET /api/v1/admin/banners (Danh sách, phân trang, lọc position & is_active, sắp xếp priority, status)
3. POST /api/v1/admin/banners (Tạo banner & validation URL, thời gian, priority, enum)
4. PUT /api/v1/admin/banners/{banner_id} (Cập nhật, validation merge time & cặp image, dọn ảnh Cloudinary cũ)
5. PATCH /api/v1/admin/banners/{banner_id}/status (Bật / tắt trạng thái banner)
6. DELETE /api/v1/admin/banners/{banner_id} (Xóa banner 204 & dọn ảnh Cloudinary)
7. GET /api/v1/banners (Public query theo position, giới hạn POPUP=1, fallback mobile_image_url & alt_text)
8. Bảo mật & RBAC (chưa đăng nhập -> 401, USER / SHIPPER gọi route admin -> 403)
"""

import io
import os
import sys
import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.main import app
from src.app.modules.banners.models import Banner, BannerPosition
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


def _attach_utc_tz(target, *args) -> None:
    """SQLite trả về naive datetime cho DateTime(timezone=True); chuẩn hóa về UTC trong phạm vi test."""
    for attr in ("start_time", "end_time", "created_at", "updated_at"):
        val = getattr(target, attr, None)
        if isinstance(val, datetime) and val.tzinfo is None:
            setattr(target, attr, val.replace(tzinfo=UTC))


@pytest.fixture(scope="function")
def db_session():
    event.listen(Banner, "load", _attach_utc_tz)
    event.listen(Banner, "refresh", _attach_utc_tz)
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
            username="admin_banner",
            email="admin_banner@shopapp.vn",
            name="Admin Banner",
            role_id=1,
            is_blocked=False,
        )
        normal_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="user_banner",
            email="user_banner@shopapp.vn",
            name="User Banner",
            role_id=2,
            is_blocked=False,
        )
        shipper_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="shipper_banner",
            email="shipper_banner@shopapp.vn",
            name="Shipper Banner",
            role_id=4,
            is_blocked=False,
        )
        session.add_all([admin_user, normal_user, shipper_user])
        session.commit()

        now = datetime.now(UTC)
        b_running = Banner(
            title="Hero Sale Tháng 12",
            image_url="https://res.cloudinary.com/demo/hero1.jpg",
            image_public_id="banners/hero1",
            mobile_image_url=None,
            mobile_image_public_id=None,
            alt_text=None,
            link_url="/products?sale=1",
            position=BannerPosition.HOME_HERO.value,
            priority=10,
            start_time=now - timedelta(days=1),
            end_time=now + timedelta(days=5),
            is_active=True,
        )
        b_scheduled = Banner(
            title="Hero Sắp Chạy",
            image_url="https://res.cloudinary.com/demo/hero2.jpg",
            image_public_id="banners/hero2",
            mobile_image_url="https://res.cloudinary.com/demo/hero2-mobile.jpg",
            mobile_image_public_id="banners/hero2-mobile",
            alt_text="Alt sắp chạy",
            link_url="https://shopapp.vn/promo",
            position=BannerPosition.HOME_HERO.value,
            priority=20,
            start_time=now + timedelta(days=2),
            end_time=now + timedelta(days=10),
            is_active=True,
        )
        b_expired = Banner(
            title="Popup Đã Hết Hạn",
            image_url="https://res.cloudinary.com/demo/popup_old.jpg",
            image_public_id="banners/popup_old",
            position=BannerPosition.POPUP.value,
            priority=50,
            start_time=now - timedelta(days=10),
            end_time=now - timedelta(days=2),
            is_active=True,
        )
        b_disabled = Banner(
            title="Grid Đang Tắt",
            image_url="https://res.cloudinary.com/demo/grid.jpg",
            image_public_id="banners/grid",
            position=BannerPosition.HOME_BANNER_GRID.value,
            priority=5,
            is_active=False,
        )
        session.add_all([b_running, b_scheduled, b_expired, b_disabled])
        session.commit()

        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)
        event.remove(Banner, "load", _attach_utc_tz)
        event.remove(Banner, "refresh", _attach_utc_tz)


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
def test_admin_banners_auth_and_rbac(db_session):
    """Chưa đăng nhập -> 401; USER / SHIPPER gọi API admin banners -> 403."""
    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as unauth_client:
        assert unauth_client.get("/api/v1/admin/banners").status_code == 401
        assert (
            unauth_client.post(
                "/api/v1/admin/banners/upload",
                files={"file": ("b.jpg", io.BytesIO(b"img"), "image/jpeg")},
            ).status_code
            == 401
        )
        assert unauth_client.post("/api/v1/admin/banners", json={}).status_code == 401
        assert unauth_client.put("/api/v1/admin/banners/1", json={}).status_code == 401
        assert (
            unauth_client.patch("/api/v1/admin/banners/1/status", json={"is_active": False}).status_code
            == 401
        )
        assert unauth_client.delete("/api/v1/admin/banners/1").status_code == 401

    for username in ("user_banner", "shipper_banner"):
        with _client_for_username(db_session, username) as client:
            res_list = client.get("/api/v1/admin/banners")
            assert res_list.status_code == 403
            assert res_list.json()["error_code"] == "FORBIDDEN_ROLE"

            res_create = client.post(
                "/api/v1/admin/banners",
                json={
                    "title": "Blocked",
                    "image_url": "https://example.com/b.jpg",
                    "image_public_id": "b1",
                    "position": "home_hero",
                },
            )
            assert res_create.status_code == 403
            assert client.patch("/api/v1/admin/banners/1/status", json={"is_active": False}).status_code == 403
            assert client.delete("/api/v1/admin/banners/1").status_code == 403

    app.dependency_overrides.clear()


# ==============================================================================
# 2. ADMIN BANNERS: UPLOAD, LIST, FILTER, STATUS COMPUTATION
# ==============================================================================
def test_admin_upload_banner_image(db_session):
    """POST /api/v1/admin/banners/upload gọi MediaService với folder BANNER."""
    with _client_for_username(db_session, "admin_banner") as client:
        with patch(
            "src.app.modules.banners.router.MediaService.upload_image",
            new=AsyncMock(
                return_value={
                    "url": "https://res.cloudinary.com/demo/uploaded-banner.png",
                    "public_id": "shop-app-platform/banners/uploaded-banner",
                    "format": "png",
                }
            ),
        ) as mock_upload:
            resp = client.post(
                "/api/v1/admin/banners/upload",
                files={"file": ("banner.png", io.BytesIO(b"fakepng"), "image/png")},
            )

        assert resp.status_code == 200
        body = resp.json()
        assert body["success"] is True
        assert body["data"]["public_id"] == "shop-app-platform/banners/uploaded-banner"
        mock_upload.assert_awaited_once()

        # Thiếu file -> 422
        assert client.post("/api/v1/admin/banners/upload").status_code == 422

    app.dependency_overrides.clear()


def test_admin_list_banners_filters_pagination_and_statuses(db_session):
    """GET /api/v1/admin/banners hỗ trợ phân trang, lọc position/is_active, sắp xếp priority & status."""
    with _client_for_username(db_session, "admin_banner") as client:
        res_all = client.get("/api/v1/admin/banners")
        assert res_all.status_code == 200
        data = res_all.json()
        assert data["total"] == 4
        assert data["page"] == 1
        assert data["limit"] == 10
        # Sắp xếp priority desc: 50 -> 20 -> 10 -> 5
        priorities = [item["priority"] for item in data["items"]]
        assert priorities == [50, 20, 10, 5]

        statuses = {item["title"]: item["status"] for item in data["items"]}
        assert statuses["Hero Sale Tháng 12"] == "running"
        assert statuses["Hero Sắp Chạy"] == "scheduled"
        assert statuses["Popup Đã Hết Hạn"] == "expired"
        assert statuses["Grid Đang Tắt"] == "disabled"

        # Lọc theo position & is_active
        res_hero = client.get(
            "/api/v1/admin/banners",
            params={"position": "home_hero", "is_active": True},
        )
        assert res_hero.status_code == 200
        assert res_hero.json()["total"] == 2

        res_inactive = client.get("/api/v1/admin/banners", params={"is_active": False})
        assert res_inactive.status_code == 200
        assert res_inactive.json()["total"] == 1
        assert res_inactive.json()["items"][0]["status"] == "disabled"

        # Phân trang page=2, limit=2
        res_page2 = client.get("/api/v1/admin/banners", params={"page": 2, "limit": 2})
        assert res_page2.status_code == 200
        assert len(res_page2.json()["items"]) == 2
        assert res_page2.json()["total"] == 4

        # Validation lỗi query -> 422
        assert client.get("/api/v1/admin/banners", params={"page": 0}).status_code == 422
        assert client.get("/api/v1/admin/banners", params={"limit": 101}).status_code == 422
        assert client.get("/api/v1/admin/banners", params={"position": "invalid_pos"}).status_code == 422

    app.dependency_overrides.clear()


# ==============================================================================
# 3. ADMIN BANNERS: CREATE & VALIDATION
# ==============================================================================
def test_admin_create_banner_success_and_validation(db_session):
    """POST /api/v1/admin/banners tạo thành công và kiểm tra đầy đủ ràng buộc schema."""
    now = datetime.now(UTC)
    with _client_for_username(db_session, "admin_banner") as client:
        valid_payload = {
            "title": "  Banner Category Laptop  ",
            "image_url": "https://res.cloudinary.com/demo/cat-laptop.jpg",
            "image_public_id": "banners/cat-laptop",
            "mobile_image_url": "https://res.cloudinary.com/demo/cat-laptop-m.jpg",
            "mobile_image_public_id": "banners/cat-laptop-m",
            "alt_text": "  Laptop giảm giá  ",
            "link_url": "/categories/laptop",
            "position": "category_top",
            "priority": 100,
            "start_time": (now - timedelta(hours=1)).isoformat(),
            "end_time": (now + timedelta(days=3)).isoformat(),
            "is_active": True,
        }
        res_ok = client.post("/api/v1/admin/banners", json=valid_payload)
        assert res_ok.status_code == 201
        created = res_ok.json()
        assert created["title"] == "Banner Category Laptop"
        assert created["alt_text"] == "Laptop giảm giá"
        assert created["position"] == "category_top"
        assert created["status"] == "running"

        base_payload = {
            "title": "Banner Lỗi",
            "image_url": "https://res.cloudinary.com/demo/ok.jpg",
            "image_public_id": "banners/ok",
            "position": "home_hero",
        }

        invalid_cases = [
            {**base_payload, "title": "   "},
            {**base_payload, "image_url": "http://insecure.com/img.jpg"},
            {**base_payload, "image_public_id": "   "},
            {**base_payload, "mobile_image_url": "http://insecure.com/m.jpg"},
            {**base_payload, "link_url": "//evil.com/phish"},
            {**base_payload, "link_url": "/\\evil.com"},
            {**base_payload, "link_url": "http://example.com"},
            {**base_payload, "priority": -1},
            {**base_payload, "priority": 10000},
            {**base_payload, "position": "unknown_slot"},
            {**base_payload, "start_time": "2026-12-01T10:00:00"},  # thiếu múi giờ
            {
                **base_payload,
                "start_time": now.isoformat(),
                "end_time": (now - timedelta(minutes=10)).isoformat(),
            },
        ]
        for bad_payload in invalid_cases:
            res_bad = client.post("/api/v1/admin/banners", json=bad_payload)
            assert res_bad.status_code == 422, f"Expected 422 for {bad_payload}"

    app.dependency_overrides.clear()


# ==============================================================================
# 4. ADMIN BANNERS: UPDATE, STATUS PATCH, DELETE & CLOUDINARY CLEANUP
# ==============================================================================
def test_admin_update_banner_edge_cases_and_cloudinary_cleanup(db_session):
    """PUT /api/v1/admin/banners/{id} kiểm tra 404, 422 và hủy ảnh cũ trên Cloudinary."""
    banner = db_session.query(Banner).filter(Banner.title == "Hero Sắp Chạy").first()
    now = datetime.now(UTC)

    with _client_for_username(db_session, "admin_banner") as client:
        # 404 khi banner không tồn tại
        assert (
            client.put("/api/v1/admin/banners/99999", json={"title": "Updated"}).status_code
            == 404
        )

        # Gửi null cho trường NOT_NULLABLE -> 422
        res_null_title = client.put(
            f"/api/v1/admin/banners/{banner.id}", json={"title": None}
        )
        assert res_null_title.status_code == 422

        # Gửi image_url mà thiếu image_public_id -> 422
        res_missing_pid = client.put(
            f"/api/v1/admin/banners/{banner.id}",
            json={"image_url": "https://res.cloudinary.com/demo/new.jpg"},
        )
        assert res_missing_pid.status_code == 422

        # Cập nhật mỗi end_time nhỏ hơn start_time đang có trong DB -> 422
        res_bad_merged_range = client.put(
            f"/api/v1/admin/banners/{banner.id}",
            json={"end_time": (now - timedelta(days=1)).isoformat()},
        )
        assert res_bad_merged_range.status_code == 422

        # Đổi ảnh chính & xóa mobile_image_url -> hủy cả 2 public_id cũ trên Cloudinary
        with patch("src.app.modules.banners.service.cloudinary.uploader.destroy") as mock_destroy:
            res_ok = client.put(
                f"/api/v1/admin/banners/{banner.id}",
                json={
                    "title": "Hero Đã Cập Nhật",
                    "image_url": "https://res.cloudinary.com/demo/hero2-v2.jpg",
                    "image_public_id": "banners/hero2-v2",
                    "mobile_image_url": None,
                    "link_url": None,
                    "priority": 99,
                },
            )
        assert res_ok.status_code == 200
        updated = res_ok.json()
        assert updated["title"] == "Hero Đã Cập Nhật"
        assert updated["image_public_id"] == "banners/hero2-v2"
        assert updated["mobile_image_url"] is None
        assert updated["mobile_image_public_id"] is None
        assert updated["link_url"] is None
        assert updated["priority"] == 99

        destroyed_pids = [call.args[0] for call in mock_destroy.call_args_list]
        assert "banners/hero2" in destroyed_pids
        assert "banners/hero2-mobile" in destroyed_pids

        # Nếu Cloudinary destroy lỗi, API update vẫn thành công (chỉ log warning)
        with patch(
            "src.app.modules.banners.service.cloudinary.uploader.destroy",
            side_effect=RuntimeError("Cloudinary down"),
        ):
            res_resilient = client.put(
                f"/api/v1/admin/banners/{banner.id}",
                json={
                    "image_url": "https://res.cloudinary.com/demo/hero2-v3.jpg",
                    "image_public_id": "banners/hero2-v3",
                },
            )
        assert res_resilient.status_code == 200

    app.dependency_overrides.clear()


def test_admin_set_status_and_delete_banner(db_session):
    """PATCH /{id}/status & DELETE /{id} (204 + dọn ảnh Cloudinary + 404)."""
    banner = db_session.query(Banner).filter(Banner.title == "Hero Sắp Chạy").first()

    with _client_for_username(db_session, "admin_banner") as client:
        # PATCH status -> false -> disabled
        res_disable = client.patch(
            f"/api/v1/admin/banners/{banner.id}/status",
            json={"is_active": False},
        )
        assert res_disable.status_code == 200
        assert res_disable.json()["is_active"] is False
        assert res_disable.json()["status"] == "disabled"

        # PATCH 404 & 422
        assert (
            client.patch("/api/v1/admin/banners/99999/status", json={"is_active": True}).status_code
            == 404
        )
        assert client.patch(f"/api/v1/admin/banners/{banner.id}/status", json={}).status_code == 422

        # DELETE 404
        assert client.delete("/api/v1/admin/banners/99999").status_code == 404

        # DELETE 204 + hủy public_id trên Cloudinary
        with patch("src.app.modules.banners.service.cloudinary.uploader.destroy") as mock_destroy:
            res_del = client.delete(f"/api/v1/admin/banners/{banner.id}")
        assert res_del.status_code == 204
        destroyed_pids = [call.args[0] for call in mock_destroy.call_args_list]
        assert "banners/hero2" in destroyed_pids
        assert "banners/hero2-mobile" in destroyed_pids

        # Kiểm tra đã xóa khỏi DB
        assert db_session.get(Banner, banner.id) is None

    app.dependency_overrides.clear()


# ==============================================================================
# 5. PUBLIC BANNERS SANITY CHECK
# ==============================================================================
def test_public_banners_endpoint(db_session):
    """GET /api/v1/banners?position=... chỉ trả banner đang chạy và áp dụng fallback + limit."""
    now = datetime.now(UTC)
    db_session.add_all(
        [
            Banner(
                title="Popup 1",
                image_url="https://res.cloudinary.com/demo/p1.jpg",
                image_public_id="banners/p1",
                position=BannerPosition.POPUP.value,
                priority=10,
                is_active=True,
            ),
            Banner(
                title="Popup 2",
                image_url="https://res.cloudinary.com/demo/p2.jpg",
                image_public_id="banners/p2",
                position=BannerPosition.POPUP.value,
                priority=99,
                start_time=now - timedelta(hours=1),
                end_time=now + timedelta(hours=5),
                is_active=True,
            ),
        ]
    )
    db_session.commit()

    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as public_client:
        res_hero = public_client.get("/api/v1/banners", params={"position": "home_hero"})
        assert res_hero.status_code == 200
        heroes = res_hero.json()
        assert len(heroes) == 1  # chỉ có b_running, loại b_scheduled
        assert heroes[0]["title"] == "Hero Sale Tháng 12"
        assert heroes[0]["mobile_image_url"] == "https://res.cloudinary.com/demo/hero1.jpg"
        assert heroes[0]["alt_text"] == "Hero Sale Tháng 12"
        assert "public, s-maxage=60" in res_hero.headers["cache-control"]

        # POPUP giới hạn tối đa 1 banner có priority cao nhất
        res_popup = public_client.get("/api/v1/banners", params={"position": "popup"})
        assert res_popup.status_code == 200
        popups = res_popup.json()
        assert len(popups) == 1
        assert popups[0]["title"] == "Popup 2"

        # Thiếu hoặc sai position -> 422
        assert public_client.get("/api/v1/banners").status_code == 422
        assert public_client.get("/api/v1/banners", params={"position": "bad"}).status_code == 422

    app.dependency_overrides.clear()
