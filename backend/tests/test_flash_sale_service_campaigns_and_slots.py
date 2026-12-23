import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from src.app.core.exceptions import AppException, BadRequestException, NotFoundException
from src.app.modules.flash_sales.schema import (
    FlashSaleCampaignClone,
    FlashSaleCampaignCloneSlot,
    FlashSaleCampaignCreate,
    FlashSaleCampaignUpdate,
    FlashSaleItemCreate,
    FlashSaleSlotCreate,
    FlashSaleSlotUpdate,
)
from src.app.modules.flash_sales.services.service_base import FlashSaleServiceBase
from src.app.modules.flash_sales.services.service_campaigns import (
    FlashSaleCampaignOperationsMixin,
    _slugify,
)
from src.app.modules.flash_sales.services.service_slots import (
    FlashSaleSlotOperationsMixin,
)


class _FlashSaleTestService(
    FlashSaleCampaignOperationsMixin,
    FlashSaleSlotOperationsMixin,
    FlashSaleServiceBase,
):
    pass


def _make_service() -> _FlashSaleTestService:
    svc = _FlashSaleTestService.__new__(_FlashSaleTestService)
    svc.db = MagicMock()
    svc.repo = MagicMock()
    return svc


def _now() -> datetime:
    return datetime.now(UTC)


def _make_campaign(
    campaign_id=1,
    is_active=False,
    slots=None,
    banner_public_id="old_pub",
    start_at=None,
    end_at=None,
):
    now = _now()
    return SimpleNamespace(
        campaign_id=campaign_id,
        name="Sale Tết",
        slug="sale-tet",
        description="Desc",
        banner_url="https://cdn.example.com/old.png",
        banner_public_id=banner_public_id,
        start_at=start_at or (now - timedelta(hours=1)),
        end_at=end_at or (now + timedelta(hours=5)),
        is_active=is_active,
        created_at=now,
        updated_at=now,
        slots=slots or [],
    )


def _make_slot(
    slot_id=10,
    campaign_id=1,
    is_active=False,
    campaign=None,
    items=None,
    start_at=None,
    end_at=None,
):
    now = _now()
    camp = campaign or _make_campaign(campaign_id=campaign_id)
    return SimpleNamespace(
        slot_id=slot_id,
        campaign_id=campaign_id,
        title="Khung 1",
        start_at=start_at or (now + timedelta(minutes=10)),
        end_at=end_at or (now + timedelta(hours=2)),
        is_active=is_active,
        campaign=camp,
        items=items or [],
    )


def _make_item(item_id=100, product_id=5, is_active=True, flash_sold=0, slot=None):
    return SimpleNamespace(
        flash_sale_item_id=item_id,
        slot_id=slot.slot_id if slot else 10,
        product_id=product_id,
        flash_price=Decimal("50000"),
        discount_percent=50,
        flash_quantity=10,
        flash_sold=flash_sold,
        limit_per_user=2,
        allow_cod=True,
        sort_order=0,
        is_active=is_active,
        product=SimpleNamespace(
            product_name="Áo thun",
            image_src="img.png",
            price=Decimal("100000"),
            sale_price=None,
            quantity=20,
        ),
        slot=slot,
    )


# ==============================================================================
# service_base.py
# ==============================================================================


def test_service_base_price_conflicts_and_warmup():
    svc = _make_service()

    # _compute_flash_price_and_discount errors & valid cases
    with pytest.raises(BadRequestException):
        svc._compute_flash_price_and_discount(Decimal("100"), Decimal("100"), None)

    with pytest.raises(BadRequestException):
        svc._compute_flash_price_and_discount(Decimal("0.001"), None, 99)

    fp, pct = svc._compute_flash_price_and_discount(Decimal("100000"), None, 25)
    assert fp == Decimal("75000.00")
    assert pct == 25

    # _assert_schedule_available with conflicts raises 409
    now = _now()
    svc.db.scalars.return_value.all.return_value = []
    svc.repo.find_product_schedule_conflicts.return_value = [
        {
            "product_id": 1,
            "product_name": "SP 1",
            "campaign_id": 1,
            "campaign_name": "C1",
            "slot_id": 2,
            "slot_title": "S2",
            "start_at": now,
            "end_at": now + timedelta(hours=1),
            "flash_price": Decimal("50000"),
        }
    ]
    with pytest.raises(AppException) as exc:
        svc._assert_schedule_available([1], now, now + timedelta(hours=1))
    assert exc.value.status_code == 409
    assert exc.value.error_code == "FLASH_SALE_SCHEDULE_CONFLICT"

    # _assert_schedule_available empty product_ids returns early
    svc.repo.find_product_schedule_conflicts.reset_mock()
    svc._assert_schedule_available([], now, now + timedelta(hours=1))
    svc.repo.find_product_schedule_conflicts.assert_not_called()

    # _validate_campaign_activation detects internal overlapping active slots
    s1 = _make_slot(slot_id=1, is_active=True, start_at=now, end_at=now + timedelta(hours=2))
    s2 = _make_slot(
        slot_id=2,
        is_active=True,
        start_at=now + timedelta(hours=1),
        end_at=now + timedelta(hours=3),
    )
    i1 = _make_item(item_id=1, product_id=7, is_active=True, slot=s1)
    i2 = _make_item(item_id=2, product_id=7, is_active=True, slot=s2)
    s1.items = [i1]
    s2.items = [i2]
    camp = _make_campaign(is_active=False, slots=[s1, s2])
    svc.repo.find_product_schedule_conflicts.return_value = []
    with pytest.raises(AppException) as exc_internal:
        svc._validate_campaign_activation(camp)
    assert exc_internal.value.status_code == 409

    # _validate_slot_activation & _validate_item_activation
    inactive_camp_slot = _make_slot(campaign=_make_campaign(is_active=False))
    svc._validate_slot_activation(inactive_camp_slot)  # no-op

    active_camp_slot = _make_slot(is_active=True, campaign=_make_campaign(is_active=True))
    active_item = _make_item(slot=active_camp_slot)
    svc._validate_item_activation(active_item)

    # _warmup_item_redis
    svc.repo.get_all_user_counts_for_item.return_value = {"u1": 1}
    with patch("src.app.modules.flash_sales.services.service_base.FlashSaleRedisService.warmup_item") as mock_warm:
        svc._warmup_item_redis(active_item, now + timedelta(hours=1))
        mock_warm.assert_called_once()


# ==============================================================================
# service_campaigns.py
# ==============================================================================


def test_campaign_list_detail_create_and_slugify():
    assert _slugify("Flash Sale Tết 2026!") == "flash-sale-tet-2026"
    assert _slugify("!!!") == "flash-sale"

    svc = _make_service()
    now = _now()
    camp = _make_campaign()
    slot = _make_slot(campaign=camp)
    slot.items = [_make_item(slot=slot)]
    camp.slots = [slot]

    svc.repo.list_campaigns.return_value = ([camp], 1)
    res_list = svc.list_campaigns(page=1, page_size=10, is_active=False, search="Sale")
    assert res_list.total == 1

    svc.repo.get_campaign_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.get_campaign_detail(999)

    svc.repo.get_campaign_by_id.return_value = camp
    svc.repo.campaign_has_orders.return_value = False
    svc.repo.slot_has_orders.return_value = False
    detail = svc.get_campaign_detail(1)
    assert detail.campaign_id == 1
    assert len(detail.slots) == 1

    # create_campaign with slug collision + banner upload
    svc.repo.get_campaign_by_slug.return_value = camp
    svc.db.refresh.side_effect = lambda obj: setattr(obj, "campaign_id", 2) or setattr(obj, "created_at", now) or setattr(obj, "updated_at", now)
    with patch(
        "src.app.modules.flash_sales.services.service_campaigns.MediaService.upload_image",
        new=AsyncMock(return_value={"url": "https://cdn.example.com/b.png", "public_id": "b_id"}),
    ):
        created = asyncio.run(
            svc.create_campaign(
                FlashSaleCampaignCreate(
                    name="Sale Mới",
                    start_at=now,
                    end_at=now + timedelta(hours=4),
                    is_active=False,
                ),
                banner=MagicMock(),
            )
        )
    assert created.banner_url == "https://cdn.example.com/b.png"


def test_clone_campaign_validation_and_success():
    svc = _make_service()
    now = _now()
    svc.repo.get_campaign_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.clone_campaign(
            999,
            FlashSaleCampaignClone(name="Clone", start_at=now, end_at=now + timedelta(hours=4)),
        )

    source = _make_campaign(campaign_id=1)
    svc.repo.get_campaign_by_id.return_value = source

    # Slot out of range
    with pytest.raises(BadRequestException):
        svc.clone_campaign(
            1,
            FlashSaleCampaignClone(
                name="Clone",
                start_at=now,
                end_at=now + timedelta(hours=4),
                slots=[
                    FlashSaleCampaignCloneSlot(
                        title="Out",
                        start_at=now - timedelta(hours=1),
                        end_at=now + timedelta(hours=2),
                    )
                ],
            ),
        )
    svc.db.rollback.assert_called()

    # Overlapping cloned slots
    with pytest.raises(BadRequestException):
        svc.clone_campaign(
            1,
            FlashSaleCampaignClone(
                name="Clone",
                start_at=now,
                end_at=now + timedelta(hours=5),
                slots=[
                    FlashSaleCampaignCloneSlot(title="S1", start_at=now, end_at=now + timedelta(hours=2)),
                    FlashSaleCampaignCloneSlot(title="S2", start_at=now + timedelta(hours=1), end_at=now + timedelta(hours=3)),
                ],
            ),
        )

    # Duplicate product in slot
    svc.db.get.return_value = SimpleNamespace(
        product_name="SP", price=Decimal("100000"), quantity=10
    )
    with pytest.raises(BadRequestException):
        svc.clone_campaign(
            1,
            FlashSaleCampaignClone(
                name="Clone",
                start_at=now,
                end_at=now + timedelta(hours=5),
                slots=[
                    FlashSaleCampaignCloneSlot(
                        title="S1",
                        start_at=now,
                        end_at=now + timedelta(hours=2),
                        items=[
                            FlashSaleItemCreate(product_id=1, flash_quantity=1, flash_price=Decimal("50000")),
                            FlashSaleItemCreate(product_id=1, flash_quantity=1, flash_price=Decimal("50000")),
                        ],
                    )
                ],
            ),
        )

    # Product 404 & stock exceeded
    svc.db.get.return_value = None
    with pytest.raises(NotFoundException):
        svc.clone_campaign(
            1,
            FlashSaleCampaignClone(
                name="Clone",
                start_at=now,
                end_at=now + timedelta(hours=5),
                slots=[
                    FlashSaleCampaignCloneSlot(
                        title="S1",
                        start_at=now,
                        end_at=now + timedelta(hours=2),
                        items=[FlashSaleItemCreate(product_id=1, flash_quantity=5, flash_price=Decimal("50000"))],
                    )
                ],
            ),
        )

    svc.db.get.return_value = SimpleNamespace(product_name="SP", price=Decimal("100000"), quantity=2)
    with pytest.raises(BadRequestException):
        svc.clone_campaign(
            1,
            FlashSaleCampaignClone(
                name="Clone",
                start_at=now,
                end_at=now + timedelta(hours=5),
                slots=[
                    FlashSaleCampaignCloneSlot(
                        title="S1",
                        start_at=now,
                        end_at=now + timedelta(hours=2),
                        items=[FlashSaleItemCreate(product_id=1, flash_quantity=5, flash_price=Decimal("50000"))],
                    )
                ],
            ),
        )


def test_update_and_delete_campaign_paths():
    svc = _make_service()
    now = _now()

    svc.repo.get_campaign_by_id.return_value = None
    with pytest.raises(NotFoundException):
        asyncio.run(svc.update_campaign(99, FlashSaleCampaignUpdate(name="X")))
    with pytest.raises(NotFoundException):
        asyncio.run(svc.delete_campaign(99))

    # Active campaign cannot be edited
    active_camp = _make_campaign(is_active=True)
    svc.repo.get_campaign_by_id.return_value = active_camp
    with pytest.raises(BadRequestException):
        asyncio.run(svc.update_campaign(1, FlashSaleCampaignUpdate(name="New")))

    # Schedule changed when campaign has orders -> 409
    inactive_camp = _make_campaign(is_active=False)
    slot = _make_slot(campaign=inactive_camp, is_active=True)
    item = _make_item(slot=slot, is_active=True)
    slot.items = [item]
    inactive_camp.slots = [slot]
    svc.repo.get_campaign_by_id.return_value = inactive_camp
    svc.repo.campaign_has_orders.return_value = True
    with pytest.raises(AppException) as exc_orders:
        asyncio.run(
            svc.update_campaign(
                1, FlashSaleCampaignUpdate(end_at=inactive_camp.end_at + timedelta(hours=1))
            )
        )
    assert exc_orders.value.status_code == 409

    # new_end <= new_start & slot outside new range & duplicate slug
    svc.repo.campaign_has_orders.return_value = False
    with pytest.raises(BadRequestException):
        asyncio.run(
            svc.update_campaign(
                1, FlashSaleCampaignUpdate(end_at=inactive_camp.start_at - timedelta(minutes=1))
            )
        )

    with pytest.raises(BadRequestException):
        asyncio.run(
            svc.update_campaign(
                1, FlashSaleCampaignUpdate(start_at=slot.start_at + timedelta(minutes=5))
            )
        )

    svc.repo.get_campaign_by_slug.return_value = _make_campaign(campaign_id=2)
    with pytest.raises(AppException) as exc_slug:
        asyncio.run(svc.update_campaign(1, FlashSaleCampaignUpdate(slug="dup-slug")))
    assert exc_slug.value.status_code == 409

    # Valid update with banner replacement & activation -> warms up redis
    svc.repo.get_campaign_by_slug.return_value = None
    svc._validate_campaign_activation = MagicMock()
    svc._warmup_item_redis = MagicMock()
    with (
        patch(
            "src.app.modules.flash_sales.services.service_campaigns.MediaService.upload_image",
            new=AsyncMock(return_value={"url": "https://cdn.example.com/new.png", "public_id": "new_pub"}),
        ),
        patch(
            "src.app.modules.flash_sales.services.service_campaigns.MediaService.delete_image",
            new=AsyncMock(),
        ) as mock_del_img,
    ):
        res = asyncio.run(
            svc.update_campaign(1, FlashSaleCampaignUpdate(is_active=True), banner=MagicMock())
        )
    assert res.is_active is True
    mock_del_img.assert_awaited_once_with("old_pub")
    svc._warmup_item_redis.assert_called_once()

    # Delete campaign with orders -> 409, then without orders -> deletes redis & banner
    svc.repo.campaign_has_orders.return_value = True
    with pytest.raises(AppException) as exc_del:
        asyncio.run(svc.delete_campaign(1))
    assert exc_del.value.status_code == 409

    svc.repo.campaign_has_orders.return_value = False
    with (
        patch("src.app.modules.flash_sales.services.service_campaigns.FlashSaleRedisService.delete_item_keys") as mock_del_keys,
        patch("src.app.modules.flash_sales.services.service_campaigns.MediaService.delete_image", new=AsyncMock()) as mock_del_banner,
    ):
        asyncio.run(svc.delete_campaign(1))
    mock_del_keys.assert_called_once_with(item.flash_sale_item_id)
    mock_del_banner.assert_awaited_once_with("new_pub")
    svc.db.delete.assert_called_with(inactive_camp)


# ==============================================================================
# service_slots.py
# ==============================================================================


def test_slot_create_update_and_delete():
    svc = _make_service()
    now = _now()
    camp = _make_campaign(
        is_active=True,
        start_at=now,
        end_at=now + timedelta(hours=6),
    )

    # create_slot errors & success
    svc.repo.get_campaign_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.create_slot(99, FlashSaleSlotCreate(start_at=now, end_at=now + timedelta(hours=1)))

    svc.repo.get_campaign_by_id.return_value = camp
    with pytest.raises(BadRequestException):
        svc.create_slot(
            1,
            FlashSaleSlotCreate(
                start_at=now - timedelta(hours=1), end_at=now + timedelta(hours=1)
            ),
        )

    svc.repo.has_overlapping_slot.return_value = True
    with pytest.raises(AppException) as exc_overlap:
        svc.create_slot(1, FlashSaleSlotCreate(start_at=now, end_at=now + timedelta(hours=1)))
    assert exc_overlap.value.status_code == 409

    svc.repo.has_overlapping_slot.return_value = False
    svc.db.refresh.side_effect = lambda obj: setattr(obj, "slot_id", 11)
    created_slot = svc.create_slot(
        1, FlashSaleSlotCreate(title="S1", start_at=now, end_at=now + timedelta(hours=2))
    )
    assert created_slot.slot_id == 11

    # update_slot errors & success
    svc.repo.get_slot_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.update_slot(999, FlashSaleSlotUpdate(title="X"))

    active_slot = _make_slot(slot_id=10, is_active=True, campaign=camp)
    svc.repo.get_slot_by_id.return_value = active_slot
    with pytest.raises(BadRequestException):
        svc.update_slot(10, FlashSaleSlotUpdate(title="Edited"))

    inactive_slot = _make_slot(
        slot_id=10,
        is_active=False,
        campaign=camp,
        start_at=now + timedelta(hours=1),
        end_at=now + timedelta(hours=3),
    )
    item = _make_item(slot=inactive_slot, is_active=True, flash_sold=0)
    inactive_slot.items = [item]
    svc.repo.get_slot_by_id.return_value = inactive_slot

    svc.repo.slot_has_orders.return_value = True
    with pytest.raises(AppException) as exc_slot_orders:
        svc.update_slot(
            10, FlashSaleSlotUpdate(end_at=inactive_slot.end_at + timedelta(minutes=30))
        )
    assert exc_slot_orders.value.status_code == 409

    svc.repo.slot_has_orders.return_value = False
    with pytest.raises(BadRequestException):
        svc.update_slot(10, FlashSaleSlotUpdate(end_at=inactive_slot.start_at))

    with pytest.raises(BadRequestException):
        svc.update_slot(10, FlashSaleSlotUpdate(end_at=camp.end_at + timedelta(hours=1)))

    svc.repo.has_overlapping_slot.return_value = True
    with pytest.raises(AppException) as exc_slot_ov:
        svc.update_slot(10, FlashSaleSlotUpdate(title="OK"))
    assert exc_slot_ov.value.status_code == 409

    svc.repo.has_overlapping_slot.return_value = False
    svc._validate_slot_activation = MagicMock()
    svc._warmup_item_redis = MagicMock()
    updated_slot = svc.update_slot(10, FlashSaleSlotUpdate(is_active=True))
    assert updated_slot.is_active is True
    svc._warmup_item_redis.assert_called_once()

    # delete_slot: sold > 0 -> 409, sold == 0 -> deletes
    svc.repo.get_slot_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.delete_slot(999)

    item.flash_sold = 2
    svc.repo.get_slot_by_id.return_value = inactive_slot
    with pytest.raises(AppException) as exc_sold:
        svc.delete_slot(10)
    assert exc_sold.value.status_code == 409

    item.flash_sold = 0
    with patch("src.app.modules.flash_sales.services.service_slots.FlashSaleRedisService.delete_item_keys") as mock_del:
        svc.delete_slot(10)
    mock_del.assert_called_once_with(item.flash_sale_item_id)
    svc.db.delete.assert_called_with(inactive_slot)
