import uuid
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

import httpx
import pytest
from fastapi import BackgroundTasks
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.app.core.auth import get_jwt_payload
from src.app.core.config import settings
from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.core.exceptions import BadRequestException, ResourceNotFoundException
from src.app.main import app
from src.app.modules.auth.service import AuthService
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.emails.schema import EmailItemSummary
from src.app.modules.emails.service import GmailSmtpEmailSender
from src.app.modules.roles.model import Role
from src.app.modules.users.model import User


@pytest.fixture()
def auth_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = SessionLocal()

    role_user = Role(id=1, name="Khách hàng", code="USER")
    db.add(role_user)
    db.flush()

    auth_id = uuid.uuid4()
    user = User(
        auth_user_id=auth_id,
        email="member@example.com",
        name="Member Test",
        username="member_test",
        provider="EMAIL",
        role_id=1,
    )
    db.add(user)
    db.commit()

    yield db, user

    app.dependency_overrides.clear()
    db.close()
    Base.metadata.drop_all(bind=engine)


def test_auth_sync_and_get_me_routes(auth_db):
    """Kiểm tra POST /api/v1/auth/sync (user mới + đã có) và GET /api/v1/auth/me."""
    db, existing_user = auth_db
    new_auth_id = uuid.uuid4()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_jwt_payload] = lambda: {
        "sub": str(new_auth_id),
        "email": "newbie@example.com",
        "app_metadata": {"provider": "email"},
    }

    client = TestClient(app)
    # 1. Sync user mới
    res_sync = client.post("/api/v1/auth/sync")
    assert res_sync.status_code == 200
    assert res_sync.json()["data"]["user_id"] is not None

    # 2. Sync lại lần 2 -> trả về cùng user_id
    res_sync_2 = client.post("/api/v1/auth/sync")
    assert res_sync_2.status_code == 200
    assert res_sync_2.json()["data"]["user_id"] == res_sync.json()["data"]["user_id"]

    # 3. GET /me cho existing_user
    app.dependency_overrides[get_jwt_payload] = lambda: {
        "sub": str(existing_user.auth_user_id),
        "app_metadata": {"providers": ["email"]},
    }
    res_me = client.get("/api/v1/auth/me")
    assert res_me.status_code == 200
    assert res_me.json()["data"]["username"] == "member_test"


def test_auth_get_me_not_found_and_sync_missing_role(auth_db):
    """Kiểm tra lỗi 404 khi user chưa sync gọi /me hoặc hệ thống thiếu role USER."""
    db, _ = auth_db

    with pytest.raises(ResourceNotFoundException):
        AuthService.get_me(db=db, auth_user_id=uuid.uuid4())

    db.query(Role).delete()
    db.commit()
    with pytest.raises(ResourceNotFoundException):
        AuthService.sync_user(db=db, auth_user_id=uuid.uuid4(), email="x@example.com")


def test_auth_forgot_and_reset_password_routes(auth_db, monkeypatch):
    """Kiểm tra route POST /forgot-password và POST /reset-password."""
    db, _ = auth_db
    mock_sender = MagicMock()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_email_sender] = lambda: mock_sender

    client = TestClient(app)
    # Test /forgot-password với email không tồn tại (trả về 200 generic an toàn)
    res_forgot = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "unknown@example.com"},
    )
    assert res_forgot.status_code == 200
    assert res_forgot.json()["success"] is True
    mock_sender.send_reset_password.assert_not_called()

    # Test /reset-password qua monkeypatch AuthService.reset_password
    monkeypatch.setattr(
        AuthService,
        "reset_password",
        staticmethod(lambda token, new_password: {"message": "OK"}),
    )
    res_reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "valid-token-hash", "new_password": "NewPassword123!"},
    )
    assert res_reset.status_code == 200
    assert res_reset.json()["success"] is True
    assert res_reset.json()["data"]["message"] == "OK"


def test_auth_change_password_route_and_validation(auth_db, monkeypatch):
    """Kiểm tra POST /api/v1/auth/change-password (thành công + tài khoản Google bị chặn)."""
    db, user = auth_db
    mock_sender = MagicMock()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_email_sender] = lambda: mock_sender

    # 1. Tài khoản OAuth Google không có email provider -> bị từ chối
    google_user = SimpleNamespace(
        user_id=user.user_id,
        email="member@example.com",
        name="Member",
        provider="GOOGLE",
    )
    app.dependency_overrides[get_current_user] = lambda: google_user
    app.dependency_overrides[get_jwt_payload] = lambda: {
        "sub": str(user.auth_user_id),
        "app_metadata": {"provider": "google", "providers": ["google"]},
    }
    client = TestClient(app)
    res_oauth = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "OldPassword123!", "new_password": "NewPassword123!"},
    )
    assert res_oauth.status_code == 400

    # 2. Tài khoản email hợp lệ -> mock change_password thành công
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_jwt_payload] = lambda: {
        "sub": str(user.auth_user_id),
        "app_metadata": {"provider": "email"},
    }
    monkeypatch.setattr(
        AuthService,
        "change_password",
        staticmethod(lambda **kwargs: {"message": "Đổi mật khẩu thành công"}),
    )
    res_ok = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "OldPassword123!", "new_password": "NewPassword123!"},
    )
    assert res_ok.status_code == 200
    assert res_ok.json()["success"] is True
    assert res_ok.json()["data"]["message"] == "Đổi mật khẩu thành công"


def test_email_test_endpoint_and_smtp_sender(monkeypatch):
    """Kiểm tra POST /api/v1/emails/test và GmailSmtpEmailSender."""
    mock_sender = MagicMock()
    app.dependency_overrides[get_email_sender] = lambda: mock_sender

    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/emails/test",
            json={
                "to_email": "receiver@example.com",
                "subject": "Hello",
                "content": "Test body",
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["success"] is True
        mock_sender.send_email.assert_called_once()
    finally:
        app.dependency_overrides.clear()

    # Kiểm tra GmailSmtpEmailSender khi thiếu SMTP_USER / SMTP_PASSWORD -> trả False an toàn
    sender = GmailSmtpEmailSender()
    monkeypatch.setattr(settings, "SMTP_USER", "")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "")
    assert sender._send_smtp_raw("a@b.com", "Sub", "<p>Hi</p>") is False

    # Kiểm tra gửi thành công với mock smtplib.SMTP
    monkeypatch.setattr(settings, "SMTP_USER", "shop@gmail.com")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "app-pass")
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_TLS", True)

    fake_smtp = MagicMock()
    fake_smtp.__enter__ = MagicMock(return_value=fake_smtp)
    fake_smtp.__exit__ = MagicMock(return_value=False)
    monkeypatch.setattr("smtplib.SMTP", lambda host, port, timeout=15: fake_smtp)

    bg = BackgroundTasks()
    sender.send_email(
        to_email="customer@example.com",
        subject="Xác nhận đơn",
        template_name="base.html",
        context={"content": "<p>Nội dung</p>"},
        background_tasks=bg,
    )
    assert len(bg.tasks) == 1
    assert (
        sender._send_smtp_raw("customer@example.com", "Sub", "<p>OK</p>", "OK") is True
    )
    fake_smtp.starttls.assert_called_once()
    fake_smtp.login.assert_called_once_with("shop@gmail.com", "app-pass")
    fake_smtp.sendmail.assert_called_once()


def test_email_all_template_helpers_and_smtp_failure(monkeypatch):
    """Kiểm tra render & gửi toàn bộ các template email nghiệp vụ và bắt lỗi SMTP an toàn."""
    sender = GmailSmtpEmailSender()
    monkeypatch.setattr(settings, "SMTP_USER", "shop@gmail.com")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "app-pass")
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_TLS", True)

    fake_smtp = MagicMock()
    fake_smtp.__enter__ = MagicMock(return_value=fake_smtp)
    fake_smtp.__exit__ = MagicMock(return_value=False)
    monkeypatch.setattr("smtplib.SMTP", lambda host, port, timeout=15: fake_smtp)

    items = [
        EmailItemSummary(
            product_name="iPhone 16",
            quantity=1,
            unit_price=Decimal(25000000),
            subtotal=Decimal(25000000),
            variant_info=None,
        )
    ]

    assert (
        sender.send_reset_password("u@e.com", "Khách", "https://fe/reset", 15) is True
    )
    assert sender.send_password_changed("u@e.com", "Khách", "22/12/2026") is True
    assert (
        sender.send_order_placed("u@e.com", "Khách", "OD01", items, "25,000,000", "COD")
        is True
    )
    assert (
        sender.send_order_shipping(
            "u@e.com", "Khách", "OD01", "TRK01", "Hà Nội", "25,000,000", items
        )
        is True
    )
    assert (
        sender.send_order_delivered(
            "u@e.com", "Khách", "OD01", "22/12/2026", "25,000,000", items
        )
        is True
    )
    assert (
        sender.send_order_cancelled(
            "u@e.com", "Khách", "OD01", "Đổi ý", "25,000,000", items
        )
        is True
    )
    assert (
        sender.send_account_status_changed(
            "u@e.com", "Khách", is_locked=True, reason="Vi phạm"
        )
        is True
    )
    assert fake_smtp.sendmail.call_count == 7

    # Khi SMTP ném lỗi -> trả False an toàn, không crash app
    def fail_smtp(*args, **kwargs):
        raise RuntimeError("SMTP connection refused")

    monkeypatch.setattr("smtplib.SMTP", fail_smtp)
    assert sender._send_smtp_raw("u@e.com", "Sub", "<p>Body</p>") is False


def test_auth_forgot_password_supabase_branches(auth_db, monkeypatch):
    """Kiểm tra AuthService.forgot_password: thiếu config, Supabase 200 (gửi email) và lỗi upstream."""
    db, _ = auth_db
    mock_sender = MagicMock()

    # 1. Thiếu SUPABASE_SERVICE_ROLE_KEY -> ném BadRequestException
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://demo.supabase.co")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "")
    with pytest.raises(BadRequestException):
        AuthService.forgot_password(
            db=db,
            email="member@example.com",
            email_sender=mock_sender,
            background_tasks=BackgroundTasks(),
        )

    # 2. Đủ config & Supabase trả 200 -> lên lịch gửi email reset password
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "srv-role-key")

    class FakeHttpx200:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, headers=None, json=None):
            return SimpleNamespace(
                status_code=200,
                json=lambda: {"hashed_token": "tok_123", "action_link": "https://act"},
            )

    monkeypatch.setattr("src.app.modules.auth.service.httpx.Client", FakeHttpx200)
    res_ok = AuthService.forgot_password(
        db=db,
        email="member@example.com",
        email_sender=mock_sender,
        background_tasks=BackgroundTasks(),
    )
    assert res_ok.message
    mock_sender.send_reset_password.assert_called_once()

    # 3. Supabase trả 500 -> ném BadRequestException
    class FakeHttpx500(FakeHttpx200):
        def post(self, url, headers=None, json=None):
            return SimpleNamespace(status_code=500, text="upstream error")

    monkeypatch.setattr("src.app.modules.auth.service.httpx.Client", FakeHttpx500)
    with pytest.raises(BadRequestException):
        AuthService.forgot_password(
            db=db,
            email="member@example.com",
            email_sender=mock_sender,
            background_tasks=BackgroundTasks(),
        )


def _make_user(
    email: str | None = "test@shopapp.vn",
    auth_user_id=None,
    name="Test User",
):
    user = MagicMock()
    user.email = email
    user.auth_user_id = auth_user_id or uuid4()
    user.name = name
    return user


def _make_mock_httpx_client(post_resp=None, put_resp=None, post_side_effect=None):
    mock_client = MagicMock()
    mock_client.__enter__.return_value = mock_client
    mock_client.__exit__.return_value = False
    if post_side_effect is not None:
        mock_client.post.side_effect = post_side_effect
    else:
        mock_client.post.return_value = post_resp
    if put_resp is not None:
        mock_client.put.return_value = put_resp
    return mock_client


def test_change_password_success_and_sends_email(monkeypatch):
    user = _make_user()
    email_sender = MagicMock()
    bg_tasks = MagicMock()

    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_URL", "https://demo.supabase.co"
    )
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", "service-key"
    )

    post_resp = httpx.Response(
        200,
        json={"access_token": "tok-123", "user": {"id": str(user.auth_user_id)}},
    )
    put_resp = httpx.Response(200, json={"id": str(user.auth_user_id)})
    mock_client = _make_mock_httpx_client(post_resp=post_resp, put_resp=put_resp)

    with patch("src.app.modules.auth.service.httpx.Client", return_value=mock_client):
        res = AuthService.change_password(
            user=user,
            auth_providers=["email"],
            current_password="old-password",
            new_password="new-password-123",
            email_sender=email_sender,
            background_tasks=bg_tasks,
        )

    assert res is not None
    email_sender.send_password_changed.assert_called_once()


def test_change_password_wrong_current_password(monkeypatch):
    user = _make_user()
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_URL", "https://demo.supabase.co"
    )
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", "service-key"
    )

    mock_client = _make_mock_httpx_client(
        post_resp=httpx.Response(400, json={"error": "invalid_grant"})
    )
    with (
        patch("src.app.modules.auth.service.httpx.Client", return_value=mock_client),
        pytest.raises(BadRequestException) as exc,
    ):
        AuthService.change_password(
            user=user,
            auth_providers=["email"],
            current_password="wrong",
            new_password="new-pass",
            email_sender=MagicMock(),
            background_tasks=MagicMock(),
        )
    assert "không chính xác" in str(exc.value.message)


def test_change_password_user_mismatch(monkeypatch):
    user = _make_user()
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_URL", "https://demo.supabase.co"
    )
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", "service-key"
    )

    post_resp = httpx.Response(
        200, json={"access_token": "tok-123", "user": {"id": str(uuid4())}}
    )
    mock_client = _make_mock_httpx_client(post_resp=post_resp)
    with (
        patch("src.app.modules.auth.service.httpx.Client", return_value=mock_client),
        pytest.raises(BadRequestException) as exc,
    ):
        AuthService.change_password(
            user=user,
            auth_providers=["email"],
            current_password="old",
            new_password="new-pass",
            email_sender=MagicMock(),
            background_tasks=MagicMock(),
        )
    assert "Không thể xác minh" in str(exc.value.message)


def test_change_password_supabase_put_failed(monkeypatch):
    user = _make_user()
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_URL", "https://demo.supabase.co"
    )
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", "service-key"
    )

    post_resp = httpx.Response(
        200, json={"access_token": "tok-123", "user": {"id": str(user.auth_user_id)}}
    )
    put_resp = httpx.Response(422, json={"msg": "Password too weak"})
    mock_client = _make_mock_httpx_client(post_resp=post_resp, put_resp=put_resp)
    with (
        patch("src.app.modules.auth.service.httpx.Client", return_value=mock_client),
        pytest.raises(BadRequestException) as exc,
    ):
        AuthService.change_password(
            user=user,
            auth_providers=["email"],
            current_password="old",
            new_password="weak",
            email_sender=MagicMock(),
            background_tasks=MagicMock(),
        )
    assert "Không thể cập nhật mật khẩu mới" in str(exc.value.message)


def test_change_password_network_exception(monkeypatch):
    user = _make_user()
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_URL", "https://demo.supabase.co"
    )
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", "service-key"
    )

    mock_client = _make_mock_httpx_client(post_side_effect=httpx.ConnectError("down"))
    with (
        patch("src.app.modules.auth.service.httpx.Client", return_value=mock_client),
        pytest.raises(BadRequestException) as exc,
    ):
        AuthService.change_password(
            user=user,
            auth_providers=["email"],
            current_password="old",
            new_password="new-pass",
            email_sender=MagicMock(),
            background_tasks=MagicMock(),
        )
    assert "Đã xảy ra lỗi" in str(exc.value.message)


def test_change_password_validation_and_email_failure_ignored(monkeypatch):
    # Thiếu email
    with pytest.raises(BadRequestException):
        AuthService.change_password(
            user=_make_user(email=None),
            auth_providers=["email"],
            current_password="old",
            new_password="new",
            email_sender=MagicMock(),
            background_tasks=MagicMock(),
        )

    # Thiếu cấu hình Supabase
    monkeypatch.setattr("src.app.modules.auth.service.settings.SUPABASE_URL", "")
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", ""
    )
    with pytest.raises(BadRequestException):
        AuthService.change_password(
            user=_make_user(),
            auth_providers=["email"],
            current_password="old",
            new_password="new",
            email_sender=MagicMock(),
            background_tasks=MagicMock(),
        )

    # Lỗi gửi email cảnh báo không làm fail đổi mật khẩu
    user = _make_user()
    email_sender = MagicMock()
    email_sender.send_password_changed.side_effect = RuntimeError("SMTP down")
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_URL", "https://demo.supabase.co"
    )
    monkeypatch.setattr(
        "src.app.modules.auth.service.settings.SUPABASE_SERVICE_ROLE_KEY", "service-key"
    )
    post_resp = httpx.Response(
        200, json={"access_token": "tok-123", "user": {"id": str(user.auth_user_id)}}
    )
    put_resp = httpx.Response(200, json={"id": str(user.auth_user_id)})
    mock_client = _make_mock_httpx_client(post_resp=post_resp, put_resp=put_resp)
    with patch("src.app.modules.auth.service.httpx.Client", return_value=mock_client):
        res = AuthService.change_password(
            user=user,
            auth_providers=["email"],
            current_password="old",
            new_password="new",
            email_sender=email_sender,
            background_tasks=MagicMock(),
        )
    assert res is not None
