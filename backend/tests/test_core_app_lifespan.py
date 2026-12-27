import asyncio
import importlib
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from src.app.core import database
from src.app.main import app, lifespan


def test_package_init_main(capsys):
    # Importing ``src.app.main`` elsewhere in the suite can replace the
    # package's ``main`` function with the submodule object.
    app_package = importlib.import_module("src.app")
    importlib.reload(app_package)
    app_package.main()
    captured = capsys.readouterr()
    assert "Hello from backend!" in captured.out


def test_get_db_closes_session():
    mock_session = MagicMock()
    with patch("src.app.core.database.SessionLocal", return_value=mock_session):
        gen = database.get_db()
        db = next(gen)
        assert db is mock_session
        try:
            next(gen)
        except StopIteration:
            pass
    mock_session.close.assert_called_once()


def test_root_endpoint():
    client = TestClient(app)
    res = client.get("/")
    assert res.status_code == 200
    assert res.json() == {"message": "Shop App API"}

    res_health = client.get("/health")
    assert res_health.status_code == 200
    assert res_health.json() == {"status": "ok"}


def test_cors_origin_list_merges_frontend_and_extra_origins():
    from src.app.core.config import Settings

    s = Settings(
        FRONTEND_URL="https://shop-app.vercel.app/",
        CORS_ORIGINS="https://preview.vercel.app, http://localhost:3000",
    )
    assert s.cors_origin_list == [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://shop-app.vercel.app",
        "https://preview.vercel.app",
    ]


def test_lifespan_with_scheduler_enabled_and_disabled(monkeypatch):
    async def _run_lifespan():
        async with lifespan(app):
            pass

    # 1. Scheduler disabled
    monkeypatch.setenv("DISABLE_SCHEDULER", "1")
    with (
        patch("src.app.main.setup_cloudinary") as mock_cloud,
        patch("src.app.main.reset_redis_client") as mock_reset_redis,
        patch("src.app.main.close_shared_http_client", new_callable=AsyncMock) as mock_close_http,
    ):
        asyncio.run(_run_lifespan())
        mock_cloud.assert_called_once()
        mock_reset_redis.assert_called_once()
        mock_close_http.assert_awaited_once()

    # 2. Scheduler enabled (starts & cancels background task)
    monkeypatch.setenv("DISABLE_SCHEDULER", "0")

    async def _fake_loop(interval_seconds: int = 60):
        await asyncio.sleep(10)

    with (
        patch("src.app.main.setup_cloudinary"),
        patch("src.app.main.flash_sale_expiry_loop", side_effect=_fake_loop),
        patch("src.app.main.reset_redis_client") as mock_reset_redis,
        patch("src.app.main.close_shared_http_client", new_callable=AsyncMock) as mock_close_http,
    ):
        asyncio.run(_run_lifespan())
        mock_reset_redis.assert_called_once()
        mock_close_http.assert_awaited_once()
