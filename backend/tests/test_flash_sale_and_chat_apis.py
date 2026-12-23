from datetime import UTC, datetime, timedelta
from decimal import Decimal
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.core.exceptions import AppException
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.chat.llm_client import GeminiClient
from src.app.modules.chat.schema import ChatHistoryItem
from src.app.modules.products.model import Product
from src.app.modules.roles.model import Role
from src.app.modules.users.model import User


@pytest.fixture()
def flash_sale_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = SessionLocal()

    role_admin = Role(id=1, name="Quản trị viên", code="ADMIN")
    role_user = Role(id=2, name="Khách hàng", code="USER")
    db.add_all([role_admin, role_user])
    db.flush()

    admin_user = User(
        auth_user_id=uuid.uuid4(),
        email="fs_admin@example.com",
        name="FS Admin",
        username="fs_admin",
        role_id=1,
    )
    normal_user = User(
        auth_user_id=uuid.uuid4(),
        email="fs_user@example.com",
        name="FS User",
        username="fs_user",
        role_id=2,
    )
    cat = Category(category_id=1, category_name="Điện thoại", slug="dien-thoai")
    db.add_all([admin_user, normal_user, cat])
    db.flush()

    p1 = Product(
        product_id=1,
        category_id=1,
        product_name="iPhone 16 Pro",
        price=Decimal("30000000.00"),
        sale_price=Decimal("28000000.00"),
        quantity=20,
        sold=0,
    )
    p2 = Product(
        product_id=2,
        category_id=1,
        product_name="Samsung S25 Ultra",
        price=Decimal("27000000.00"),
        sale_price=Decimal("25000000.00"),
        quantity=15,
        sold=0,
    )
    db.add_all([p1, p2])
    db.commit()

    yield db, admin_user, normal_user

    app.dependency_overrides.clear()
    db.close()
    Base.metadata.drop_all(bind=engine)


def test_flash_sale_admin_lifecycle_and_public_routes(flash_sale_db, monkeypatch):
    """Kiểm tra trọn vẹn vòng đời Admin Flash Sale (Campaign -> Slot -> Item -> Public Active/Items -> Cleanup)."""
    db, admin_user, normal_user = flash_sale_db
    now = datetime.now(UTC)
    monkeypatch.setattr("src.app.core.redis.get_redis_client", lambda: None)

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: normal_user

    client = TestClient(app)
    # 1. User thường không được phép truy cập Admin Flash Sale -> 403
    res_forbidden = client.get("/api/v1/admin/flash-sales/campaigns")
    assert res_forbidden.status_code == 403

    # 2. Admin tạo campaign mới
    app.dependency_overrides[get_current_user] = lambda: admin_user
    camp_start = (now - timedelta(hours=1)).isoformat()
    camp_end = (now + timedelta(days=1)).isoformat()
    res_create = client.post(
        "/api/v1/admin/flash-sales/campaigns",
        data={
            "name": "Siêu Sale Cuối Năm",
            "description": "Giảm sâu cuối năm",
            "start_at": camp_start,
            "end_at": camp_end,
            "is_active": "true",
        },
    )
    assert res_create.status_code == 201
    campaign_id = res_create.json()["data"]["campaign_id"]

    # 3. Danh sách + chi tiết + cập nhật campaign
    res_list = client.get("/api/v1/admin/flash-sales/campaigns?period=ongoing")
    assert res_list.status_code == 200
    assert res_list.json()["data"]["total"] >= 1

    res_detail = client.get(f"/api/v1/admin/flash-sales/campaigns/{campaign_id}")
    assert res_detail.status_code == 200
    assert res_detail.json()["data"]["name"] == "Siêu Sale Cuối Năm"

    # Tạm ngưng chiến dịch trước khi sửa tên -> sửa tên -> bật lại
    res_pause = client.patch(
        f"/api/v1/admin/flash-sales/campaigns/{campaign_id}",
        data={"is_active": "false"},
    )
    assert res_pause.status_code == 200

    res_upd = client.patch(
        f"/api/v1/admin/flash-sales/campaigns/{campaign_id}",
        data={"name": "Siêu Sale Cuối Năm VIP"},
    )
    assert res_upd.status_code == 200
    assert res_upd.json()["data"]["name"] == "Siêu Sale Cuối Năm VIP"

    res_resume = client.patch(
        f"/api/v1/admin/flash-sales/campaigns/{campaign_id}",
        data={"is_active": "true"},
    )
    assert res_resume.status_code == 200

    # 4. Tạo Slot đang diễn ra trong campaign
    slot_start = (now - timedelta(minutes=15)).isoformat()
    slot_end = (now + timedelta(hours=2)).isoformat()
    res_slot = client.post(
        f"/api/v1/admin/flash-sales/campaigns/{campaign_id}/slots",
        json={
            "title": "Khung 10h - 12h",
            "start_at": slot_start,
            "end_at": slot_end,
            "is_active": True,
        },
    )
    assert res_slot.status_code == 201
    slot_id = res_slot.json()["data"]["slot_id"]

    # 5. Lấy ứng viên sản phẩm cho slot
    res_candidates = client.get(f"/api/v1/admin/flash-sales/slots/{slot_id}/product-candidates")
    assert res_candidates.status_code == 200
    assert res_candidates.json()["data"]["total"] == 2

    # 6. Thêm sản phẩm vào slot
    res_add_items = client.post(
        f"/api/v1/admin/flash-sales/slots/{slot_id}/items",
        json={
            "items": [
                {
                    "product_id": 1,
                    "flash_price": "19900000.00",
                    "flash_quantity": 5,
                    "limit_per_user": 1,
                    "allow_cod": True,
                    "is_active": True,
                }
            ]
        },
    )
    assert res_add_items.status_code == 201
    item_id = res_add_items.json()["data"][0]["flash_sale_item_id"]

    # 7. Tạm ngưng item trước khi sửa flash_quantity -> sửa -> bật lại
    assert client.patch(
        f"/api/v1/admin/flash-sales/items/{item_id}",
        json={"is_active": False},
    ).status_code == 200

    res_upd_item = client.patch(
        f"/api/v1/admin/flash-sales/items/{item_id}",
        json={"flash_quantity": 8},
    )
    assert res_upd_item.status_code == 200
    assert res_upd_item.json()["data"]["flash_quantity"] == 8

    assert client.patch(
        f"/api/v1/admin/flash-sales/items/{item_id}",
        json={"is_active": True},
    ).status_code == 200

    # 8. Public routes: /flash-sales/active & /flash-sales/slots/{slot_id}/items
    res_active = client.get("/api/v1/flash-sales/active")
    assert res_active.status_code == 200
    assert res_active.json()["data"]["active_slots"][0]["slot_id"] == slot_id

    res_slot_items = client.get(f"/api/v1/flash-sales/slots/{slot_id}/items")
    assert res_slot_items.status_code == 200
    assert len(res_slot_items.json()["data"]["items"]) == 1

    # 9. Tắt active toàn bộ item trong slot & xóa item -> slot -> campaign
    res_toggle = client.patch(
        f"/api/v1/admin/flash-sales/slots/{slot_id}/items/active",
        json={"is_active": False},
    )
    assert res_toggle.status_code == 200

    assert client.delete(f"/api/v1/admin/flash-sales/items/{item_id}").status_code == 200
    assert client.delete(f"/api/v1/admin/flash-sales/slots/{slot_id}").status_code == 200
    assert client.delete(f"/api/v1/admin/flash-sales/campaigns/{campaign_id}").status_code == 200


@pytest.mark.anyio
async def test_gemini_client_generate_reply_and_embed_error_paths(monkeypatch):
    """Kiểm tra GeminiClient xử lý thiếu key, retry 503 thành công, 429 và timeout."""
    # 1. Thiếu API key -> 503 CHAT_NOT_CONFIGURED
    no_key_client = GeminiClient(api_key="")
    with pytest.raises(AppException) as exc_info:
        await no_key_client.generate_reply(system_prompt="sys", message="hi", history=[])
    assert exc_info.value.status_code == 503

    with pytest.raises(AppException) as exc_embed:
        await no_key_client.embed_text("hello")
    assert exc_embed.value.status_code == 503

    # 2. Fake HTTP client: lần 1 trả 503, lần 2 trả 200 thành công
    call_count = 0

    class FakeHttpClient:
        async def post(self, url, **kwargs):
            nonlocal call_count
            call_count += 1
            if "embedContent" in url:
                return httpx.Response(200, json={"embedding": {"values": [0.1, 0.2]}})
            if call_count == 1:
                return httpx.Response(503, text="overloaded")
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "Xin chào quý khách"}]}}]},
            )

    monkeypatch.setattr("src.app.modules.chat.llm_client._get_shared_http_client", lambda t: FakeHttpClient())
    monkeypatch.setattr("asyncio.sleep", lambda s: _noop_coro())

    client = GeminiClient(api_key="fake-key")
    reply = await client.generate_reply(
        system_prompt="sys",
        message="Chào shop",
        history=[ChatHistoryItem(role="user", content="Trước đó")],
    )
    assert reply == "Xin chào quý khách"
    assert call_count == 2

    vec = await client.embed_text("chuột logitech")
    assert vec == [0.1, 0.2]

    # 3. 429 liên tiếp -> ném 429 CHAT_RATE_LIMITED
    class RateLimitHttpClient:
        async def post(self, url, **kwargs):
            return httpx.Response(429, text="quota exceeded")

    monkeypatch.setattr("src.app.modules.chat.llm_client._get_shared_http_client", lambda t: RateLimitHttpClient())
    with pytest.raises(AppException) as exc_429:
        await client.generate_reply(system_prompt="sys", message="hi", history=[])
    assert exc_429.value.status_code == 429

    # 4. Timeout -> ném 504 CHAT_TIMEOUT
    class TimeoutHttpClient:
        async def post(self, url, **kwargs):
            raise httpx.TimeoutException("timed out")

    monkeypatch.setattr("src.app.modules.chat.llm_client._get_shared_http_client", lambda t: TimeoutHttpClient())
    with pytest.raises(AppException) as exc_timeout:
        await client.generate_reply(system_prompt="sys", message="hi", history=[])
    assert exc_timeout.value.status_code == 504


async def _noop_coro():
    return None


def test_flash_sale_slots_update_and_campaign_clone(flash_sale_db, monkeypatch):
    monkeypatch.setattr("src.app.core.redis.get_redis_client", lambda: None)
    db, admin_user, normal_user = flash_sale_db
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: admin_user
    client = TestClient(app)

    now = datetime.now(UTC)
    c_start = (now + timedelta(days=1)).isoformat()
    c_end = (now + timedelta(days=2)).isoformat()

    res_camp = client.post(
        "/api/v1/admin/flash-sales/campaigns",
        data={
            "name": "Campaign Clone Source",
            "start_at": c_start,
            "end_at": c_end,
            "is_active": "false",
        },
    )
    assert res_camp.status_code == 201
    camp_id = res_camp.json()["data"]["campaign_id"]

    s_start = (now + timedelta(days=1, hours=1)).isoformat()
    s_end = (now + timedelta(days=1, hours=3)).isoformat()
    res_slot = client.post(
        f"/api/v1/admin/flash-sales/campaigns/{camp_id}/slots",
        json={"title": "Slot Gốc", "start_at": s_start, "end_at": s_end, "is_active": False},
    )
    assert res_slot.status_code == 201
    slot_id = res_slot.json()["data"]["slot_id"]

    # Update slot title & time
    res_patch_slot = client.patch(
        f"/api/v1/admin/flash-sales/slots/{slot_id}",
        json={
            "title": "Slot Đã Sửa",
            "start_at": (now + timedelta(days=1, hours=2)).isoformat(),
            "end_at": (now + timedelta(days=1, hours=4)).isoformat(),
        },
    )
    assert res_patch_slot.status_code == 200
    assert res_patch_slot.json()["data"]["title"] == "Slot Đã Sửa"

    # Invalid slot bounds (outside campaign end_at) -> 400
    res_bad_slot = client.patch(
        f"/api/v1/admin/flash-sales/slots/{slot_id}",
        json={"end_at": (now + timedelta(days=5)).isoformat()},
    )
    assert res_bad_slot.status_code == 400

    # Clone campaign with new slot & item
    clone_start = (now + timedelta(days=3)).isoformat()
    clone_end = (now + timedelta(days=4)).isoformat()
    res_clone = client.post(
        f"/api/v1/admin/flash-sales/campaigns/{camp_id}/clone",
        json={
            "name": "Campaign Cloned",
            "description": "Nhân bản",
            "start_at": clone_start,
            "end_at": clone_end,
            "slots": [
                {
                    "title": "Slot Clone 1",
                    "start_at": (now + timedelta(days=3, hours=1)).isoformat(),
                    "end_at": (now + timedelta(days=3, hours=3)).isoformat(),
                    "items": [
                        {
                            "product_id": 1,
                            "discount_percent": 20,
                            "flash_quantity": 3,
                            "limit_per_user": 1,
                        }
                    ],
                }
            ],
        },
    )
    assert res_clone.status_code == 201
    cloned_data = res_clone.json()["data"]
    assert cloned_data["campaign_id"] != camp_id
    assert cloned_data["name"] == "Campaign Cloned"
    assert len(cloned_data["slots"]) == 1
    assert len(cloned_data["slots"][0]["items"]) == 1
