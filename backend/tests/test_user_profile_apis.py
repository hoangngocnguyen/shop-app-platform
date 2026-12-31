"""
Kiểm thử toàn diện cho module Users Profile (src/app/modules/users):
1. GET /api/v1/users/me (Lấy thông tin profile cá nhân)
2. PATCH /api/v1/users/me (Cập nhật profile chữ: name, username, phone, date_of_birth; trùng username -> 409; validation)
3. PATCH /api/v1/users/me/avatar (Upload avatar mới lên Cloudinary, xóa avatar cũ nếu đã có)
4. DELETE /api/v1/users/me/avatar (Xóa avatar hiện tại, báo 400 nếu chưa có avatar)
5. Auth & trạng thái tài khoản (chưa đăng nhập -> 401, user chưa đồng bộ -> 401 USER_NOT_SYNCED, bị khóa -> 403 ACCOUNT_LOCKED)
"""

import io
import os
import sys
import uuid
from datetime import UTC, date, datetime, timedelta
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.app.core.auth import get_current_auth_id
from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.main import app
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
        user_role = Role(id=2, code="USER", name="Khách hàng")
        session.add(user_role)
        session.commit()

        user1 = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="trang_nguyen",
            email="trang@shopapp.vn",
            name="Nguyễn Thu Trang",
            phone="0901234567",
            date_of_birth=date(2000, 5, 15),
            avatar_url=None,
            avatar_public_id=None,
            role_id=2,
            is_blocked=False,
        )
        user2 = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="other_user",
            email="other@shopapp.vn",
            name="Người Dùng Khác",
            phone="0909876543",
            role_id=2,
            is_blocked=False,
        )
        blocked_user = User(
            user_id=uuid.uuid4(),
            auth_user_id=uuid.uuid4(),
            username="blocked_user",
            email="blocked_u@shopapp.vn",
            name="Tài Khoản Khóa",
            role_id=2,
            is_blocked=True,
        )
        session.add_all([user1, user2, blocked_user])
        session.commit()

        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


def _client_for_user(db_session, user: User) -> TestClient:
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: user
    return TestClient(app)


# ==============================================================================
# 1. AUTHENTICATION & ACCOUNT STATUS
# ==============================================================================
def test_users_me_auth_and_account_states(db_session):
    """Chưa đăng nhập -> 401; auth_id chưa có trong DB -> 401 USER_NOT_SYNCED; tài khoản khóa -> 403 ACCOUNT_LOCKED."""
    def override_get_db():
        yield db_session

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as unauth_client:
        assert unauth_client.get("/api/v1/users/me").status_code == 401
        assert unauth_client.patch("/api/v1/users/me", json={"name": "New"}).status_code == 401
        assert (
            unauth_client.patch(
                "/api/v1/users/me/avatar",
                files={"file": ("a.png", io.BytesIO(b"img"), "image/png")},
            ).status_code
            == 401
        )
        assert unauth_client.delete("/api/v1/users/me/avatar").status_code == 401

    # Auth UUID hợp lệ nhưng chưa sync bảng users -> 401 USER_NOT_SYNCED
    app.dependency_overrides[get_current_auth_id] = lambda: uuid.uuid4()
    with TestClient(app) as unsynced_client:
        res_unsynced = unsynced_client.get("/api/v1/users/me")
        assert res_unsynced.status_code == 401
        assert res_unsynced.json()["error_code"] == "USER_NOT_SYNCED"

    # User bị khóa -> 403 ACCOUNT_LOCKED
    blocked = db_session.query(User).filter(User.username == "blocked_user").first()
    app.dependency_overrides[get_current_auth_id] = lambda: blocked.auth_user_id
    with TestClient(app) as blocked_client:
        res_blocked = blocked_client.get("/api/v1/users/me")
        assert res_blocked.status_code == 403
        assert res_blocked.json()["error_code"] == "ACCOUNT_LOCKED"

    app.dependency_overrides.clear()


# ==============================================================================
# 2. GET & PATCH PROFILE
# ==============================================================================
def test_get_and_update_my_profile(db_session):
    """GET /api/v1/users/me & PATCH /api/v1/users/me (cập nhật từng phần, giữ username, trùng username -> 409)."""
    user1 = db_session.query(User).filter(User.username == "trang_nguyen").first()

    with _client_for_user(db_session, user1) as client:
        # GET profile
        res_get = client.get("/api/v1/users/me")
        assert res_get.status_code == 200
        data = res_get.json()["data"]
        assert data["user_id"] == str(user1.user_id)
        assert data["name"] == "Nguyễn Thu Trang"
        assert data["username"] == "trang_nguyen"
        assert data["email"] == "trang@shopapp.vn"
        assert data["phone"] == "0901234567"
        assert data["date_of_birth"] == "2000-05-15"

        # PATCH cập nhật hợp lệ và giữ nguyên username hiện tại -> không báo trùng
        res_patch = client.patch(
            "/api/v1/users/me",
            json={
                "name": "Trang Đã Cập Nhật",
                "username": "trang_nguyen",
                "phone": "0988111222",
                "date_of_birth": "1999-12-31",
            },
        )
        assert res_patch.status_code == 200
        updated = res_patch.json()["data"]
        assert updated["name"] == "Trang Đã Cập Nhật"
        assert updated["phone"] == "0988111222"
        assert updated["date_of_birth"] == "1999-12-31"

        # PATCH đổi sang username mới chưa ai dùng -> 200
        res_new_uname = client.patch("/api/v1/users/me", json={"username": "trang_v2"})
        assert res_new_uname.status_code == 200
        assert res_new_uname.json()["data"]["username"] == "trang_v2"

        # PATCH đổi sang username đã thuộc về user khác -> 409 Conflict
        res_dup = client.patch("/api/v1/users/me", json={"username": "other_user"})
        assert res_dup.status_code == 409
        assert "Username" in res_dup.json()["message"]

    app.dependency_overrides.clear()


def test_update_my_profile_validation_errors(db_session):
    """Kiểm tra validation: SĐT sai định dạng, ngày sinh tương lai, tên rỗng, username < 3 ký tự."""
    user1 = db_session.query(User).filter(User.username == "trang_nguyen").first()
    tomorrow = (datetime.now(UTC).date() + timedelta(days=1)).isoformat()

    with _client_for_user(db_session, user1) as client:
        # Họ tên / số điện thoại bỏ trống hoặc null -> 400
        for bad_name in (None, "   "):
            res_name = client.patch("/api/v1/users/me", json={"name": bad_name})
            assert res_name.status_code == 400

        for bad_phone in (None, "", "   "):
            res_empty_phone = client.patch("/api/v1/users/me", json={"phone": bad_phone})
            assert res_empty_phone.status_code == 400

        # Số điện thoại sai định dạng (CustomException trong validator -> 400)
        for bad_phone in ("1234567890", "090123", "090123456a"):
            res_phone = client.patch("/api/v1/users/me", json={"phone": bad_phone})
            assert res_phone.status_code == 400

        # Ngày sinh ở tương lai -> 400
        res_dob = client.patch("/api/v1/users/me", json={"date_of_birth": tomorrow})
        assert res_dob.status_code == 400

        # Ràng buộc Pydantic Field -> 422
        assert client.patch("/api/v1/users/me", json={"name": ""}).status_code == 422
        assert client.patch("/api/v1/users/me", json={"username": "ab"}).status_code == 422
        assert client.patch("/api/v1/users/me", json={"date_of_birth": "not-a-date"}).status_code == 422

    app.dependency_overrides.clear()


# ==============================================================================
# 3. AVATAR UPLOAD & DELETE
# ==============================================================================
def test_update_and_delete_my_avatar(db_session):
    """PATCH & DELETE /api/v1/users/me/avatar: upload lần đầu, thay thế xóa ảnh cũ, xóa & lỗi chưa có avatar."""
    user1 = db_session.query(User).filter(User.username == "trang_nguyen").first()

    with _client_for_user(db_session, user1) as client:
        # Chưa có avatar mà xóa -> 400
        res_del_empty = client.delete("/api/v1/users/me/avatar")
        assert res_del_empty.status_code == 400

        # Thiếu file khi PATCH avatar -> 422
        assert client.patch("/api/v1/users/me/avatar").status_code == 422

        # Upload avatar lần 1 (chưa có ảnh cũ -> không gọi delete_image)
        with patch(
            "src.app.modules.users.service.MediaService.upload_image",
            new=AsyncMock(
                return_value={
                    "url": "https://res.cloudinary.com/demo/avatar1.png",
                    "public_id": f"avatars/{user1.user_id}/avatar1",
                }
            ),
        ) as mock_up_1, patch(
            "src.app.modules.users.service.MediaService.delete_image",
            new=AsyncMock(return_value={"message": "OK"}),
        ) as mock_del_1:
            res_up_1 = client.patch(
                "/api/v1/users/me/avatar",
                files={"file": ("avatar1.png", io.BytesIO(b"img1"), "image/png")},
            )
        assert res_up_1.status_code == 200
        assert res_up_1.json()["data"]["avatar_url"] == "https://res.cloudinary.com/demo/avatar1.png"
        assert mock_up_1.call_args.kwargs["folder"] == f"shop-app-platform/users/avatars/{user1.user_id}"
        mock_del_1.assert_not_awaited()

        # Upload avatar lần 2 -> phải xóa public_id cũ trước khi lưu ảnh mới
        with patch(
            "src.app.modules.users.service.MediaService.upload_image",
            new=AsyncMock(
                return_value={
                    "url": "https://res.cloudinary.com/demo/avatar2.png",
                    "public_id": f"avatars/{user1.user_id}/avatar2",
                }
            ),
        ), patch(
            "src.app.modules.users.service.MediaService.delete_image",
            new=AsyncMock(return_value={"message": "OK"}),
        ) as mock_del_2:
            res_up_2 = client.patch(
                "/api/v1/users/me/avatar",
                files={"file": ("avatar2.png", io.BytesIO(b"img2"), "image/png")},
            )
        assert res_up_2.status_code == 200
        assert res_up_2.json()["data"]["avatar_url"] == "https://res.cloudinary.com/demo/avatar2.png"
        mock_del_2.assert_awaited_once_with(f"avatars/{user1.user_id}/avatar1")

        # Xóa avatar thành công -> gọi delete_image và set avatar_url = None
        with patch(
            "src.app.modules.users.service.MediaService.delete_image",
            new=AsyncMock(return_value={"message": "OK"}),
        ) as mock_del_3:
            res_del_ok = client.delete("/api/v1/users/me/avatar")
        assert res_del_ok.status_code == 200
        assert res_del_ok.json()["data"]["avatar_url"] is None
        mock_del_3.assert_awaited_once_with(f"avatars/{user1.user_id}/avatar2")

        db_session.refresh(user1)
        assert user1.avatar_url is None
        assert user1.avatar_public_id is None

        # Trường hợp user chỉ có avatar_url nhưng không có avatar_public_id -> xóa DB và không gọi delete_image
        user1.avatar_url = "https://external.example.com/pic.jpg"
        db_session.commit()
        with patch(
            "src.app.modules.users.service.MediaService.delete_image",
            new=AsyncMock(return_value={"message": "OK"}),
        ) as mock_del_4:
            res_del_url_only = client.delete("/api/v1/users/me/avatar")
        assert res_del_url_only.status_code == 200
        assert res_del_url_only.json()["data"]["avatar_url"] is None
        mock_del_4.assert_not_awaited()

    app.dependency_overrides.clear()
