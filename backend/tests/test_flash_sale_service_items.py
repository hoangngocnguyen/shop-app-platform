from decimal import Decimal
from types import SimpleNamespace
from typing import Any, cast
from unittest.mock import MagicMock, patch

import pytest

from src.app.core.exceptions import AppException, BadRequestException, NotFoundException
from src.app.modules.flash_sales.schema import (
    FlashSaleItemBulkCreate,
    FlashSaleItemCreate,
    FlashSaleItemUpdate,
)
from src.app.modules.flash_sales.services.service_items import (
    FlashSaleItemOperationsMixin,
)


def _make_service() -> Any:
    svc = cast(Any, FlashSaleItemOperationsMixin.__new__(FlashSaleItemOperationsMixin))
    svc.db = MagicMock()
    svc.repo = MagicMock()
    svc._assert_schedule_available = MagicMock()
    svc._compute_flash_price_and_discount = MagicMock(return_value=(Decimal(80000), 20))
    svc._warmup_item_redis = MagicMock()
    svc._build_item_response = MagicMock(
        side_effect=lambda i: {"id": i.flash_sale_item_id}
    )
    svc._validate_item_activation = MagicMock()
    return svc


def _make_slot(is_active=True, campaign_active=True, items=None):
    return SimpleNamespace(
        slot_id=1,
        is_active=is_active,
        campaign=SimpleNamespace(is_active=campaign_active),
        start_at="2026-12-23T00:00:00Z",
        end_at="2026-12-24T00:00:00Z",
        items=items or [],
    )


def _make_item(
    item_id=10, product_id=1, is_active=False, flash_sold=0, qty=10, slot=None
):
    return SimpleNamespace(
        flash_sale_item_id=item_id,
        product_id=product_id,
        is_active=is_active,
        flash_sold=flash_sold,
        flash_quantity=qty,
        flash_price=Decimal(80000),
        discount_percent=20,
        product=SimpleNamespace(price=Decimal(100000), quantity=20),
        slot=slot or _make_slot(),
    )


def test_add_items_errors():
    svc = _make_service()
    payload = FlashSaleItemBulkCreate(
        items=[
            FlashSaleItemCreate(
                product_id=1, flash_quantity=5, flash_price=Decimal(80000)
            )
        ]
    )

    # 1. Slot không tồn tại
    svc.repo.get_slot_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.add_items_to_slot(99, payload)

    # 2. Trùng sản phẩm trong slot
    svc.repo.get_slot_by_id.return_value = _make_slot(
        items=[SimpleNamespace(product_id=1)]
    )
    with pytest.raises(AppException) as exc:
        svc.add_items_to_slot(1, payload)
    assert exc.value.status_code == 409
    svc.db.rollback.assert_called()

    # 3. Sản phẩm không tồn tại
    svc.repo.get_slot_by_id.return_value = _make_slot(items=[])
    svc.db.get.return_value = None
    with pytest.raises(NotFoundException):
        svc.add_items_to_slot(1, payload)

    # 4. Vượt quá tồn kho
    svc.db.get.return_value = SimpleNamespace(
        product_name="Áo", quantity=2, price=Decimal(100000)
    )
    with pytest.raises(BadRequestException):
        svc.add_items_to_slot(1, payload)


def test_add_items_inactive_deletes_redis():
    svc = _make_service()
    svc.repo.get_slot_by_id.return_value = _make_slot(is_active=False)
    svc.db.get.return_value = SimpleNamespace(
        product_name="Áo", quantity=10, price=Decimal(100000)
    )
    payload = FlashSaleItemBulkCreate(
        items=[
            FlashSaleItemCreate(
                product_id=1,
                flash_quantity=5,
                flash_price=Decimal(80000),
                is_active=False,
            )
        ]
    )

    with patch(
        "src.app.modules.flash_sales.services.service_items.FlashSaleRedisService.delete_item_keys"
    ) as mock_del:
        res = svc.add_items_to_slot(1, payload)

    assert len(res) == 1
    mock_del.assert_called_once()


def test_update_item_branches():
    svc = _make_service()

    # 1. Not found
    svc.repo.get_item_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.update_item(99, FlashSaleItemUpdate(is_active=True))

    # 2. Đang active mà sửa field khác -> 400
    active_item = _make_item(is_active=True)
    svc.repo.get_item_by_id.return_value = active_item
    with pytest.raises(BadRequestException):
        svc.update_item(10, FlashSaleItemUpdate(flash_quantity=5))

    # 3. flash_quantity < flash_sold -> 400
    sold_item = _make_item(is_active=False, flash_sold=5)
    svc.repo.get_item_by_id.return_value = sold_item
    with pytest.raises(BadRequestException):
        svc.update_item(10, FlashSaleItemUpdate(flash_quantity=2))

    # 4. flash_quantity > product.quantity + flash_sold -> 400
    with pytest.raises(BadRequestException):
        svc.update_item(10, FlashSaleItemUpdate(flash_quantity=999))

    # 5. Bật active + đổi giá hợp lệ -> gọi _validate_item_activation & _warmup_item_redis
    inactive_item = _make_item(is_active=False, flash_sold=0)
    svc.repo.get_item_by_id.return_value = inactive_item
    res = svc.update_item(
        10, FlashSaleItemUpdate(is_active=True, flash_price=Decimal(70000))
    )
    assert res == {"id": 10}
    svc._validate_item_activation.assert_called_once()
    svc._warmup_item_redis.assert_called_once()


def test_set_slot_items_active_and_delete_and_warmup():
    svc = _make_service()

    # set_slot_items_active not found
    svc.repo.get_slot_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.set_slot_items_active(99, True)

    # set_slot_items_active True -> warmup
    item = _make_item(is_active=False)
    svc.repo.get_slot_by_id.return_value = _make_slot(items=[item])
    svc.db.scalars.return_value.all.return_value = []
    svc.db.query.return_value.filter.return_value.with_for_update.return_value.all.return_value = [
        item
    ]
    res = svc.set_slot_items_active(1, True)
    assert res.total == 1
    assert res.changed == 1
    svc._warmup_item_redis.assert_called()

    # set_slot_items_active False -> delete Redis keys
    with patch(
        "src.app.modules.flash_sales.services.service_items.FlashSaleRedisService.delete_item_keys"
    ) as mock_del:
        res_off = svc.set_slot_items_active(1, False)
    assert res_off.total == 1
    mock_del.assert_called_once()

    # delete_item: not found
    svc.repo.get_item_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.delete_item(99)

    # delete_item: đã phát sinh đơn -> 409
    svc.repo.get_item_by_id.return_value = _make_item(flash_sold=3)
    with pytest.raises(AppException) as exc:
        svc.delete_item(10)
    assert exc.value.status_code == 409

    # warmup_slot_to_redis: not found
    svc.repo.get_slot_by_id.return_value = None
    with pytest.raises(NotFoundException):
        svc.warmup_slot_to_redis(99)

    # warmup_slot_to_redis: slot tắt -> return 0
    svc.repo.get_slot_by_id.return_value = _make_slot(is_active=False)
    assert svc.warmup_slot_to_redis(1) == 0

    # warmup_slot_to_redis: slot bật -> đếm item active
    svc.repo.get_slot_by_id.return_value = _make_slot(
        items=[_make_item(is_active=True), _make_item(item_id=11, is_active=False)]
    )
    assert svc.warmup_slot_to_redis(1) == 1
