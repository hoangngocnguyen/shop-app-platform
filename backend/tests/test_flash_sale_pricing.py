from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from src.app.core.database import Base
from src.app.core.exceptions import build_api_error_response
from src.app.modules.categories.model import Category
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.flash_sales.pricing import (
    FlashSaleFallbackReason,
    resolve_effective_price,
)
from src.app.modules.flash_sales.repository import FlashSaleRepository
from src.app.modules.orders.schemas.checkout_schema import CheckoutItemResponse
from src.app.modules.products.model import Product


def _product(*, quantity: int = 5, sale_price: str = "80"):
    return SimpleNamespace(
        price=Decimal(100), sale_price=Decimal(sale_price), quantity=quantity
    )


def _item(*, sold: int = 0, quota: int = 5, limit: int = 2, flash_price: str = "50"):
    return SimpleNamespace(
        flash_price=Decimal(flash_price),
        flash_quantity=quota,
        flash_sold=sold,
        limit_per_user=limit,
    )


def test_flash_price_precedes_regular_sale_price():
    result = resolve_effective_price(_product(), _item(), requested_qty=1)
    assert result.effective_price == Decimal(50)
    assert result.original_price == Decimal(100)
    assert result.is_flash_sale_applied is True


def test_quantity_over_user_limit_falls_back_for_entire_line():
    result = resolve_effective_price(_product(), _item(limit=2), requested_qty=3)
    assert result.effective_price == Decimal(80)
    assert result.is_flash_sale_applied is False
    assert result.fallback_reason is FlashSaleFallbackReason.EXCEEDS_USER_LIMIT
    assert (
        result.fallback_reason.value
        == "Số lượng vượt quá giới hạn mua Flash Sale của bạn."
    )


def test_checkout_api_serializes_fallback_reason_as_vietnamese_text():
    item = CheckoutItemResponse(
        product_id=1,
        product_name="Sản phẩm mẫu",
        price=Decimal(80),
        quantity=3,
        total_price=Decimal(240),
        fallback_reason=FlashSaleFallbackReason.EXCEEDS_USER_LIMIT,
    )
    assert item.model_dump(mode="json")["fallback_reason"] == (
        "Số lượng vượt quá giới hạn mua Flash Sale của bạn."
    )


def test_sold_out_quota_falls_back_to_regular_sale_price():
    result = resolve_effective_price(_product(), _item(sold=5, quota=5))
    assert result.effective_price == Decimal(80)
    assert result.fallback_reason is FlashSaleFallbackReason.EXCEEDS_QUOTA


def test_no_flash_sale_uses_regular_sale_without_warning_reason():
    result = resolve_effective_price(_product(), None)
    assert result.effective_price == Decimal(80)
    assert result.fallback_reason is None


def test_schedule_conflict_requires_all_flags_and_uses_half_open_ranges():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(
        engine,
        tables=[
            Category.__table__,
            Product.__table__,
            FlashSaleCampaign.__table__,
            FlashSaleSlot.__table__,
            FlashSaleItem.__table__,
        ],
    )
    with Session(engine) as db:
        category = Category(category_name="Test", slug="test")
        db.add(category)
        db.flush()
        product = Product(
            product_name="Test product",
            price=Decimal(100),
            quantity=10,
            category_id=category.category_id,
        )
        campaign_start = datetime.now(UTC) + timedelta(hours=1)
        campaign = FlashSaleCampaign(
            name="Active",
            slug="active",
            start_at=campaign_start,
            end_at=campaign_start + timedelta(hours=3),
            is_active=True,
        )
        db.add_all([product, campaign])
        db.flush()
        slot = FlashSaleSlot(
            campaign_id=campaign.campaign_id,
            start_at=campaign_start,
            end_at=campaign_start + timedelta(hours=1),
            is_active=True,
        )
        db.add(slot)
        db.flush()
        item = FlashSaleItem(
            slot_id=slot.slot_id,
            product_id=product.product_id,
            flash_price=Decimal(50),
            flash_quantity=5,
            flash_sold=0,
            limit_per_user=1,
            is_active=True,
        )
        db.add(item)
        db.flush()

        repo = FlashSaleRepository(db)
        overlaps = repo.find_product_schedule_conflicts(
            [product.product_id],
            campaign_start + timedelta(minutes=30),
            campaign_start + timedelta(hours=2),
            exclude_slot_id=999,
        )
        assert len(overlaps) == 1
        adjacent = repo.find_product_schedule_conflicts(
            [product.product_id],
            campaign_start + timedelta(hours=1),
            campaign_start + timedelta(hours=2),
            exclude_slot_id=999,
        )
        assert adjacent == []
        item.is_active = False
        db.flush()
        assert (
            repo.find_product_schedule_conflicts(
                [product.product_id],
                campaign_start,
                campaign_start + timedelta(hours=2),
                exclude_slot_id=999,
            )
            == []
        )


def test_error_response_includes_structured_details_only_when_provided():
    conflicts = {
        "conflicts": [
            {"product_id": 17, "campaign_name": "Sale", "flash_price": "50.00"}
        ]
    }
    response = build_api_error_response(
        status_code=409,
        message="Schedule conflict",
        error_code="FLASH_SALE_SCHEDULE_CONFLICT",
        details=conflicts,
    )
    assert response.body
    assert (
        b'"details":{"conflicts":[{"product_id":17,"campaign_name":"Sale","flash_price":"50.00"}]}'
        in response.body
    )

    ordinary_error = build_api_error_response(400, "Bad request")
    assert b'"details"' not in ordinary_error.body
