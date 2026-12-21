"""
Bộ kiểm thử tự động cho Media APIs (/api/v1/media).
Mock Cloudinary uploader để chạy độc lập, không gọi mạng thật.
"""

import os
import sys
from io import BytesIO
from unittest.mock import patch

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from src.app.main import app
from src.app.modules.media.service import settings as media_settings

client = TestClient(app)


def test_upload_image_rejects_non_image():
    res = client.post(
        "/api/v1/media/upload",
        files={"file": ("notes.txt", BytesIO(b"hello"), "text/plain")},
    )
    assert res.status_code == 400


def test_upload_image_success_with_mocked_cloudinary(monkeypatch):
    monkeypatch.setattr(media_settings, "CLOUDINARY_CLOUD_NAME", "demo")
    monkeypatch.setattr(media_settings, "CLOUDINARY_API_KEY", "key")
    monkeypatch.setattr(media_settings, "CLOUDINARY_API_SECRET", "secret")

    fake_cloudinary_res = {
        "public_id": "shop-app/products/img1",
        "secure_url": "https://res.cloudinary.com/demo/image/upload/img1.png",
        "format": "png",
    }

    with patch("cloudinary.uploader.upload", return_value=fake_cloudinary_res) as mock_up:
        res = client.post(
            "/api/v1/media/upload",
            params={"folder": "products"},
            files={"file": ("test.png", BytesIO(b"fake-png-bytes"), "image/png")},
        )

    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["data"]["public_id"] == "shop-app/products/img1"
    assert body["data"]["url"] == "https://res.cloudinary.com/demo/image/upload/img1.png"
    mock_up.assert_called_once()


def test_delete_image_success_and_error():
    with patch(
        "cloudinary.uploader.destroy", return_value={"result": "ok"}
    ) as mock_del:
        res_ok = client.delete(
            "/api/v1/media/delete", params={"public_id": "shop-app/products/img1"}
        )
    assert res_ok.status_code == 200
    assert res_ok.json()["public_id"] == "shop-app/products/img1"
    mock_del.assert_called_once()

    with patch("cloudinary.uploader.destroy", return_value={"result": "not found"}):
        res_fail = client.delete(
            "/api/v1/media/delete", params={"public_id": "missing-id"}
        )
    assert res_fail.status_code == 400
