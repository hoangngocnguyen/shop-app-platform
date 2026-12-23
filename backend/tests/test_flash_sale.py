import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any, cast
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.app.core.database import Base
from src.app.core.exceptions import AppException, BadRequestException
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.categories.model import Category
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.flash_sales.scheduler import (
    cancel_expired_flash_sale_orders,
    flash_sale_expiry_loop,
)
from src.app.modules.flash_sales.schema import (
    FlashSaleCampaignCreate,
    FlashSaleItemBulkCreate,
    FlashSaleItemCreate,
    FlashSaleSlotCreate,
)
from src.app.modules.flash_sales.service import FlashSaleService
from src.app.modules.orders.enums.order_enums import (
    CheckoutType,
    PaymentMethod,
)
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.schemas.checkout_schema import (
    BuyNowItem,
    CheckoutPreviewRequest,
)
from src.app.modules.orders.schemas.order_requests import (
    CreateOrderRequest,
    OrderItemPreviewRequest,
)
from src.app.modules.orders.services.checkout_service import CheckoutService
from src.app.modules.orders.services.order_service import OrderService
from src.app.modules.products.model import Product
from src.app.modules.roles.model import Role
from src.app.modules.shipping_addresses.model import ShippingAddress
from src.app.modules.users.model import User


class InMemoryFakeRedis:
    """Fake Redis hỗ trợ các lệnh cơ bản và giả lập Lua Script cho unit/concurrency test."""

    def __init__(self) -> None:
        self.kv: dict[str, str] = {}
        self.hashes: dict[str, dict[str, int]] = {}

    def pipeline(self):
        return self

    def set(self, key: str, value, ex: int | None = None):
        self.kv[key] = str(value)
        return self

    def delete(self, *keys: str):
        for k in keys:
            self.kv.pop(k, None)
            self.hashes.pop(k, None)
        return self

    def hset(self, key: str, mapping: dict[str, int]):
        self.hashes[key] = {str(k): int(v) for k, v in mapping.items()}
        return self

    def expire(self, key: str, ttl: int):
        return self

    def execute(self):
        return []

    def eval(self, script: str, numkeys: int, *args):
        keys = args[:numkeys]
        argv = args[numkeys:]
        if "DECRBY" in script:
            s_key, u_key = keys[0], keys[1]
            user_id, qty, limit = str(argv[0]), int(argv[1]), int(argv[2])
            if s_key not in self.kv:
                return -3
            stock = int(self.kv[s_key])
            if stock < qty:
                return -1
            bought = self.hashes.get(u_key, {}).get(user_id, 0)
            if bought + qty > limit:
                return -2
            self.kv[s_key] = str(stock - qty)
            self.hashes.setdefault(u_key, {})[user_id] = bought + qty
            return 1
        else:
            s_key, u_key = keys[0], keys[1]
            user_id, qty, dec_user = str(argv[0]), int(argv[1]), str(argv[2])
            if s_key in self.kv:
                self.kv[s_key] = str(int(self.kv[s_key]) + qty)
            if dec_user == "1" and u_key in self.hashes:
                cur = self.hashes[u_key].get(user_id, 0)
                nxt = cur - qty
                if nxt <= 0:
                    self.hashes[u_key].pop(user_id, None)
                else:
                    self.hashes[u_key][user_id] = nxt
            return 1


def _make_session_factory():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False, autocommit=False), engine


def _seed_base_data(db):
    role = Role(name="Khách hàng", code="USER")
    db.add(role)
    db.flush()

    user = User(
        auth_user_id=uuid4(),
        email="buyer@example.com",
        name="Buyer One",
        role_id=role.id,
    )
    db.add(user)
    db.flush()

    addr = ShippingAddress(
        user_id=user.user_id,
        recipient_name="Buyer One",
        phone="0901234567",
        province_code="79",
        ward_code="01",
        address_line="123 Lê Lợi",
        is_default=True,
    )
    db.add(addr)

    cat = Category(category_name="Điện thoại", slug="dien-thoai")
    db.add(cat)
    db.flush()

    product = Product(
        product_name="iPhone 16 Pro",
        price=Decimal("30000000.00"),
        quantity=20,
        sold=0,
        category_id=cat.category_id,
    )
    db.add(product)
    db.commit()
    db.refresh(user)
    db.refresh(addr)
    db.refresh(product)
    return user, addr, product


def test_redis_lua_reserve_and_release():
    fake_redis: Any = cast(Any, InMemoryFakeRedis())
    end_at = datetime.now(UTC) + timedelta(hours=1)
    assert FlashSaleRedisService.warmup_item(
        flash_sale_item_id=10,
        remaining_stock=3,
        slot_end_at=end_at,
        client=fake_redis,
    )

    # User A mua 2 -> OK (limit 2)
    assert (
        FlashSaleRedisService.reserve_item(10, "user-a", 2, 2, client=fake_redis) == 1
    )
    # User A mua thêm 1 -> vượt limit (-2)
    assert (
        FlashSaleRedisService.reserve_item(10, "user-a", 1, 2, client=fake_redis) == -2
    )
    # User B mua 2 -> hết suất (-1, chỉ còn 1)
    assert (
        FlashSaleRedisService.reserve_item(10, "user-b", 2, 2, client=fake_redis) == -1
    )
    # User B mua 1 -> OK
    assert (
        FlashSaleRedisService.reserve_item(10, "user-b", 1, 2, client=fake_redis) == 1
    )
    # Release cho user-a nhưng giữ user count (anti-hoarding)
    FlashSaleRedisService.release_item(
        10, "user-a", 2, decrement_user_count=False, client=fake_redis
    )
    # Stock đã tăng lại 2, user-c mua được nhưng user-a vẫn bị chặn limit!
    assert (
        FlashSaleRedisService.reserve_item(10, "user-a", 1, 2, client=fake_redis) == -2
    )
    assert (
        FlashSaleRedisService.reserve_item(10, "user-c", 2, 2, client=fake_redis) == 1
    )


def test_flash_sale_full_flow_allow_cod_limit_and_auto_cancel():
    SessionLocal, _ = _make_session_factory()
    fake_redis = InMemoryFakeRedis()

    with patch("src.app.core.redis.get_redis_client", return_value=fake_redis):
        with SessionLocal() as db:
            user, addr, product = _seed_base_data(db)
            fs_service = FlashSaleService(db)
            now = datetime.now(UTC)

            import asyncio

            campaign = asyncio.run(
                fs_service.create_campaign(
                    FlashSaleCampaignCreate(
                        name="Weekend Sale",
                        start_at=now - timedelta(hours=1),
                        end_at=now + timedelta(hours=5),
                    )
                )
            )
            slot = fs_service.create_slot(
                campaign.campaign_id,
                FlashSaleSlotCreate(
                    title="Khung giờ vàng",
                    start_at=now - timedelta(minutes=30),
                    end_at=now + timedelta(hours=2),
                ),
            )
            items = fs_service.add_items_to_slot(
                slot.slot_id,
                FlashSaleItemBulkCreate(
                    items=[
                        FlashSaleItemCreate(
                            product_id=product.product_id,
                            discount_percent=50,
                            flash_quantity=5,
                            limit_per_user=1,
                            allow_cod=False,
                        )
                    ]
                ),
            )
            fs_item = items[0]
            assert fs_item.flash_price == Decimal("15000000.00")

            # 1. Checkout preview áp giá Flash Sale & allow_cod=False
            order_repo = OrderRepository(db)
            checkout = CheckoutService(order_repo).preview_checkout(
                user.user_id,
                CheckoutPreviewRequest(
                    checkout_type=CheckoutType.BUY_NOW,
                    buy_now_item=BuyNowItem(product_id=product.product_id, quantity=1),
                ),
            )
            assert checkout.subtotal == Decimal("15000000.00")
            assert checkout.allow_cod is False
            assert checkout.items[0].is_flash_sale is True

            order_service = OrderService(order_repo)

            # 2. Chọn COD khi allow_cod=False -> bị từ chối
            with pytest.raises(BadRequestException) as cod_exc:
                order_service.create_order(
                    user_id=user.user_id,
                    request=CreateOrderRequest(
                        checkout_type=CheckoutType.BUY_NOW,
                        address_id=addr.id,
                        payment_method=PaymentMethod.COD,
                        items=[
                            OrderItemPreviewRequest(
                                product_id=product.product_id,
                                quantity=1,
                                price=Decimal("15000000.00"),
                            )
                        ],
                        expected_subtotal=Decimal("15000000.00"),
                    ),
                )
            assert cod_exc.value.error_code == "FLASH_SALE_COD_NOT_ALLOWED"

            # 3. Đặt bằng VNPAY -> thành công, có payment_expires_at ~15 phút
            created = order_service.create_order(
                user_id=user.user_id,
                request=CreateOrderRequest(
                    checkout_type=CheckoutType.BUY_NOW,
                    address_id=addr.id,
                    payment_method=PaymentMethod.VNPAY,
                    items=[
                        OrderItemPreviewRequest(
                            product_id=product.product_id,
                            quantity=1,
                            price=Decimal("15000000.00"),
                        )
                    ],
                    expected_subtotal=Decimal("15000000.00"),
                ),
            )
            db_order = order_repo.get_order_by_id(created.order_id)
            assert db_order is not None
            assert db_order.payment_expires_at is not None

            # 4. Giả lập quá hạn 15 phút -> scheduler tự động hủy & hoàn kho
            cancelled = cancel_expired_flash_sale_orders(
                db, now=datetime.now(UTC) + timedelta(minutes=16)
            )
            assert cancelled == 1

            db.refresh(product)
            fs_row = db.get(FlashSaleItem, fs_item.flash_sale_item_id)
            assert fs_row is not None
            assert product.quantity == 20
            assert fs_row.flash_sold == 0

            # 5. Anti-hoarding: user bị hủy do timeout vẫn bị tính vào limit_per_user=1
            with pytest.raises(BadRequestException) as limit_exc:
                order_service.create_order(
                    user_id=user.user_id,
                    request=CreateOrderRequest(
                        checkout_type=CheckoutType.BUY_NOW,
                        address_id=addr.id,
                        payment_method=PaymentMethod.VNPAY,
                        items=[
                            OrderItemPreviewRequest(
                                product_id=product.product_id,
                                quantity=1,
                                price=Decimal("15000000.00"),
                            )
                        ],
                        expected_subtotal=Decimal("15000000.00"),
                    ),
                )
            assert limit_exc.value.error_code == "FLASH_SALE_LIMIT_EXCEEDED"


def test_concurrency_anti_oversell_postgres_fallback(tmp_path):
    """Giả lập 15 user mua đồng thời 1 sản phẩm chỉ có flash_quantity=5 (không Redis -> test DB atomic lock)."""
    db_file = tmp_path / "concurrent.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False, "timeout": 15},
    )
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    now = datetime.now(UTC)

    with SessionLocal() as db:
        role = Role(name="Khách hàng", code="USER")
        db.add(role)
        cat = Category(category_name="Laptop", slug="laptop")
        db.add(cat)
        db.flush()

        product = Product(
            product_name="MacBook Flash",
            price=Decimal("20000000.00"),
            quantity=50,
            sold=0,
            category_id=cat.category_id,
        )
        db.add(product)
        db.flush()

        campaign = FlashSaleCampaign(
            name="Concurrent Sale",
            slug="concurrent-sale",
            start_at=now - timedelta(hours=1),
            end_at=now + timedelta(hours=2),
            is_active=True,
        )
        db.add(campaign)
        db.flush()

        slot = FlashSaleSlot(
            campaign_id=campaign.campaign_id,
            title="Slot 1",
            start_at=now - timedelta(minutes=10),
            end_at=now + timedelta(hours=1),
            is_active=True,
        )
        db.add(slot)
        db.flush()

        fs_item = FlashSaleItem(
            slot_id=slot.slot_id,
            product_id=product.product_id,
            flash_price=Decimal("10000000.00"),
            discount_percent=50,
            flash_quantity=5,
            flash_sold=0,
            limit_per_user=1,
            allow_cod=True,
            is_active=True,
        )
        db.add(fs_item)
        db.flush()

        buyers = []
        for idx in range(15):
            u = User(
                auth_user_id=uuid4(),
                email=f"u{idx}@example.com",
                name=f"User {idx}",
                role_id=role.id,
            )
            db.add(u)
            db.flush()
            a = ShippingAddress(
                user_id=u.user_id,
                recipient_name=f"User {idx}",
                phone="0900000000",
                province_code="79",
                ward_code="01",
                address_line="123",
                is_default=True,
            )
            db.add(a)
            db.flush()
            buyers.append((u.user_id, a.id))
        db.commit()
        product_id = product.product_id
        fs_item_id = fs_item.flash_sale_item_id

    def attempt_buy(buyer):
        uid, aid = buyer
        with SessionLocal() as thread_db:
            svc = OrderService(OrderRepository(thread_db))
            try:
                svc.create_order(
                    user_id=uid,
                    request=CreateOrderRequest(
                        checkout_type=CheckoutType.BUY_NOW,
                        address_id=aid,
                        payment_method=PaymentMethod.COD,
                        items=[
                            OrderItemPreviewRequest(
                                product_id=product_id,
                                quantity=1,
                                price=Decimal("10000000.00"),
                            )
                        ],
                        expected_subtotal=Decimal("10000000.00"),
                    ),
                )
                return True
            except AppException:
                return False

    with (
        patch("src.app.core.redis.get_redis_client", return_value=None),
        ThreadPoolExecutor(max_workers=10) as pool,
    ):
        results = list(pool.map(attempt_buy, buyers))

    assert sum(1 for r in results if r) == 5
    with SessionLocal() as db:
        fs_row = db.get(FlashSaleItem, fs_item_id)
        prod_row = db.get(Product, product_id)
        assert fs_row is not None
        assert prod_row is not None
        assert fs_row.flash_sold == 5
        assert prod_row.quantity == 45


def test_create_campaign_invalid_date_range_returns_422_with_cors():
    from fastapi.testclient import TestClient

    from src.app.core.database import get_db
    from src.app.main import app
    from src.app.modules.flash_sales.admin_router import admin_flash_sale_router

    SessionLocal, _ = _make_session_factory()

    def override_get_db():
        with SessionLocal() as db:
            yield db

    # Override require_role("ADMIN") dependency attached on admin_flash_sale_router
    admin_dep = admin_flash_sale_router.dependencies[0].dependency
    assert admin_dep is not None
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[admin_dep] = lambda: None

    try:
        client = TestClient(app, raise_server_exceptions=True)
        now = datetime.now(UTC)
        response = client.post(
            "/api/v1/admin/flash-sales/campaigns",
            headers={"Origin": "http://localhost:3000"},
            data={
                "name": "Test invalid date range",
                "start_at": (now + timedelta(hours=2)).isoformat(),
                "end_at": (now + timedelta(hours=1)).isoformat(),
                "is_active": "true",
            },
        )
        assert response.status_code == 422
        assert (
            response.headers.get("access-control-allow-origin")
            == "http://localhost:3000"
        )
        body = response.json()
        assert body["success"] is False
        assert body["error_code"] == "VALIDATION_ERROR"
        assert body["message"] == "Thời gian kết thúc phải lớn hơn thời gian bắt đầu"
        assert (
            body["errors"]["request"]
            == "Thời gian kết thúc phải lớn hơn thời gian bắt đầu"
        )
    finally:
        app.dependency_overrides.clear()


def _fake_session_local():
    mock_cm = MagicMock()
    mock_cm.__enter__.return_value = MagicMock()
    mock_cm.__exit__.return_value = False
    return mock_cm


def test_flash_sale_expiry_loop_cancels_orders_and_stops_on_cancel():
    with (
        patch(
            "src.app.modules.flash_sales.scheduler.SessionLocal",
            return_value=_fake_session_local(),
        ),
        patch(
            "src.app.modules.flash_sales.scheduler.cancel_expired_flash_sale_orders",
            return_value=2,
        ) as mock_cancel,
        patch(
            "src.app.modules.flash_sales.scheduler.asyncio.sleep",
            side_effect=asyncio.CancelledError(),
        ),
        pytest.raises(asyncio.CancelledError),
    ):
        asyncio.run(flash_sale_expiry_loop(interval_seconds=1))

    mock_cancel.assert_called_once()


def test_flash_sale_expiry_loop_handles_general_exception():
    with (
        patch(
            "src.app.modules.flash_sales.scheduler.SessionLocal",
            return_value=_fake_session_local(),
        ),
        patch(
            "src.app.modules.flash_sales.scheduler.cancel_expired_flash_sale_orders",
            side_effect=RuntimeError("DB temporarily unavailable"),
        ),
        patch(
            "src.app.modules.flash_sales.scheduler.asyncio.sleep",
            side_effect=asyncio.CancelledError(),
        ),
        pytest.raises(asyncio.CancelledError),
    ):
        asyncio.run(flash_sale_expiry_loop(interval_seconds=1))


def test_flash_sale_expiry_loop_reraises_cancelled_error():
    with (
        patch(
            "src.app.modules.flash_sales.scheduler.SessionLocal",
            return_value=_fake_session_local(),
        ),
        patch(
            "src.app.modules.flash_sales.scheduler.cancel_expired_flash_sale_orders",
            side_effect=asyncio.CancelledError(),
        ),
        pytest.raises(asyncio.CancelledError),
    ):
        asyncio.run(flash_sale_expiry_loop(interval_seconds=1))
