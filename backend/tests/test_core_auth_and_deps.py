import asyncio
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

import jwt
import pytest
from fastapi.security import HTTPAuthorizationCredentials

from src.app.core import auth, deps
from src.app.core.exceptions import ForbiddenException, UnauthorizedException


def test_get_jwks_client_valid_and_invalid(monkeypatch):
    auth.get_jwks_client.cache_clear()
    monkeypatch.setattr(auth.settings, "SUPABASE_URL", "")
    assert auth.get_jwks_client() is None

    auth.get_jwks_client.cache_clear()
    monkeypatch.setattr(auth.settings, "SUPABASE_URL", "ftp://invalid.example.com")
    assert auth.get_jwks_client() is None

    auth.get_jwks_client.cache_clear()
    monkeypatch.setattr(auth.settings, "SUPABASE_URL", "https://example.supabase.co")
    with patch("src.app.core.auth.jwt.PyJWKClient") as mock_client_cls:
        mock_instance = MagicMock()
        mock_client_cls.return_value = mock_instance
        client = auth.get_jwks_client()
        assert client is mock_instance
        mock_client_cls.assert_called_once_with(
            "https://example.supabase.co/auth/v1/.well-known/jwks.json"
        )
    auth.get_jwks_client.cache_clear()


def test_get_jwt_payload_missing_config():
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="tok")
    with patch("src.app.core.auth.get_jwks_client", return_value=None):
        with pytest.raises(UnauthorizedException) as exc:
            asyncio.run(auth.get_jwt_payload(creds))
        assert exc.value.error_code == "AUTH_CONFIG_ERROR"


def test_get_jwt_payload_success_and_invalid_token():
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="tok")
    mock_jwks = MagicMock()
    mock_jwks.get_signing_key_from_jwt.return_value = SimpleNamespace(key="pub-key")

    with (
        patch("src.app.core.auth.get_jwks_client", return_value=mock_jwks),
        patch("src.app.core.auth.jwt.decode", return_value={"sub": str(uuid4())}) as mock_decode,
    ):
        payload = asyncio.run(auth.get_jwt_payload(creds))
        assert "sub" in payload
        mock_decode.assert_called_once()

    with (
        patch("src.app.core.auth.get_jwks_client", return_value=mock_jwks),
        patch("src.app.core.auth.jwt.decode", side_effect=jwt.ExpiredSignatureError("expired")),
    ):
        with pytest.raises(UnauthorizedException) as exc:
            asyncio.run(auth.get_jwt_payload(creds))
        assert exc.value.error_code == "INVALID_TOKEN"


def test_get_current_and_optional_auth_id():
    uid = uuid4()
    assert asyncio.run(auth.get_current_auth_id({"sub": str(uid)})) == uid
    assert asyncio.run(auth.get_optional_current_auth_id(None)) is None

    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="tok")
    with patch("src.app.core.auth.get_jwt_payload", return_value={"sub": str(uid)}):
        assert asyncio.run(auth.get_optional_current_auth_id(creds)) == uid

    with patch("src.app.core.auth.get_jwt_payload", side_effect=RuntimeError("bad")):
        assert asyncio.run(auth.get_optional_current_auth_id(creds)) is None


def test_deps_get_current_user_and_id():
    uid = uuid4()
    auth_id = uuid4()
    db = MagicMock()

    db.scalar.return_value = None
    with pytest.raises(UnauthorizedException) as exc:
        asyncio.run(deps.get_current_user(auth_id=auth_id, db=db))
    assert exc.value.error_code == "USER_NOT_SYNCED"

    db.scalar.return_value = SimpleNamespace(user_id=uid, is_blocked=True)
    with pytest.raises(ForbiddenException) as exc2:
        asyncio.run(deps.get_current_user(auth_id=auth_id, db=db))
    assert exc2.value.error_code == "ACCOUNT_LOCKED"

    active_user = SimpleNamespace(user_id=uid, is_blocked=False)
    db.scalar.return_value = active_user
    user = asyncio.run(deps.get_current_user(auth_id=auth_id, db=db))
    assert user is active_user
    assert asyncio.run(deps.get_current_user_id(current_user=user)) == uid


def test_deps_get_optional_current_user():
    db = MagicMock()
    assert asyncio.run(deps.get_optional_current_user(auth_id=None, db=db)) is None

    auth_id = uuid4()
    db.scalar.return_value = None
    assert asyncio.run(deps.get_optional_current_user(auth_id=auth_id, db=db)) is None

    db.scalar.return_value = SimpleNamespace(is_blocked=True)
    assert asyncio.run(deps.get_optional_current_user(auth_id=auth_id, db=db)) is None

    active_user = SimpleNamespace(is_blocked=False)
    db.scalar.return_value = active_user
    assert asyncio.run(deps.get_optional_current_user(auth_id=auth_id, db=db)) is active_user


def test_deps_require_role_and_any_role():
    admin_checker = deps.require_role("ADMIN")
    admin_user = SimpleNamespace(role=SimpleNamespace(code="admin"))
    customer_user = SimpleNamespace(role=SimpleNamespace(code="CUSTOMER"))
    no_role_user = SimpleNamespace(role=None)

    assert asyncio.run(admin_checker(current_user=admin_user)) is admin_user

    with pytest.raises(ForbiddenException) as exc:
        asyncio.run(admin_checker(current_user=customer_user))
    assert exc.value.error_code == "FORBIDDEN_ROLE"

    with pytest.raises(ForbiddenException):
        asyncio.run(admin_checker(current_user=no_role_user))

    multi_checker = deps.require_any_role(["ADMIN", "EDITOR"])
    editor_user = SimpleNamespace(role=SimpleNamespace(code="editor"))
    assert asyncio.run(multi_checker(current_user=editor_user)) is editor_user

    with pytest.raises(ForbiddenException) as exc2:
        asyncio.run(multi_checker(current_user=customer_user))
    assert exc2.value.error_code == "FORBIDDEN_ROLE"
