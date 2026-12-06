from sqlalchemy import select

from src.app.core.exceptions import AppException, BadRequestException, NotFoundException
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.flash_sales.model import FlashSaleItem
from src.app.modules.flash_sales.schema import (
    FlashSaleItemBulkCreate,
    FlashSaleItemResponse,
    FlashSaleItemUpdate,
    FlashSaleSlotItemsActiveResult,
)
from src.app.modules.products.model import Product
from src.app.modules.flash_sales.services.service_base import FlashSaleServiceBase


class FlashSaleItemOperationsMixin(FlashSaleServiceBase):
    def add_items_to_slot(
        self, slot_id: int, payload: FlashSaleItemBulkCreate
    ) -> list[FlashSaleItemResponse]:
        # 1. Them san pham vao khung gio va cap nhat Redis.
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)

        existing_product_ids = {i.product_id for i in slot.items}
        incoming_ids = [i.product_id for i in payload.items if i.is_active]
        if slot.is_active and slot.campaign.is_active:
            self._assert_schedule_available(
                incoming_ids, slot.start_at, slot.end_at, slot.slot_id
            )
        created_items: list[FlashSaleItem] = []

        try:
            for item_req in payload.items:
                if item_req.product_id in existing_product_ids:
                    raise AppException(
                        status_code=409,
                        message=f"Sản phẩm #{item_req.product_id} đã có trong khung giờ này",
                        error_code="DUPLICATE_FLASH_SALE_ITEM",
                    )
                product = self.db.get(Product, item_req.product_id)
                if not product:
                    raise NotFoundException("Sản phẩm", item_req.product_id)
                if item_req.flash_quantity > product.quantity:
                    raise BadRequestException(
                        f"Suất Flash Sale ({item_req.flash_quantity}) cho '{product.product_name}' "
                        f"không được vượt quá tồn kho hiện tại ({product.quantity})"
                    )
                fp, pct = self._compute_flash_price_and_discount(
                    product.price, item_req.flash_price, item_req.discount_percent
                )
                fs_item = FlashSaleItem(
                    slot_id=slot_id,
                    product_id=item_req.product_id,
                    flash_price=fp,
                    discount_percent=pct,
                    flash_quantity=item_req.flash_quantity,
                    flash_sold=0,
                    limit_per_user=item_req.limit_per_user,
                    allow_cod=item_req.allow_cod,
                    sort_order=item_req.sort_order,
                    is_active=item_req.is_active,
                )
                self.db.add(fs_item)
                existing_product_ids.add(item_req.product_id)
                created_items.append(fs_item)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        for fs_item in created_items:
            self.db.refresh(fs_item)
            if fs_item.is_active and slot.is_active and slot.campaign.is_active:
                self._warmup_item_redis(fs_item, slot.end_at)
            else:
                FlashSaleRedisService.delete_item_keys(fs_item.flash_sale_item_id)

        return [self._build_item_response(i) for i in created_items]

    def update_item(
        self, item_id: int, payload: FlashSaleItemUpdate
    ) -> FlashSaleItemResponse:
        # 1. Cap nhat mat hang Flash Sale va trang thai ton kho.
        item = self.repo.get_item_by_id(item_id)
        if not item:
            raise NotFoundException("Sản phẩm Flash Sale", item_id)

        data = payload.model_dump(exclude_unset=True)
        if data.get("is_active") is True and not item.is_active:
            self._validate_item_activation(item)
        if item.is_active and bool(set(data) - {"is_active"}):
            raise BadRequestException(
                "Hãy tạm ngưng sản phẩm Flash Sale trước khi chỉnh sửa"
            )
        if "flash_quantity" in data:
            new_qty = data["flash_quantity"]
            if new_qty < item.flash_sold:
                raise BadRequestException(
                    f"flash_quantity ({new_qty}) không được nhỏ hơn số lượng đã bán ({item.flash_sold})"
                )
            if item.product and new_qty > item.product.quantity + item.flash_sold:
                raise BadRequestException(
                    "flash_quantity vượt quá tồn kho hiện tại của sản phẩm"
                )

        if "flash_price" in data or "discount_percent" in data:
            fp, pct = self._compute_flash_price_and_discount(
                item.product.price,
                data.get("flash_price"),
                data.get("discount_percent"),
            )
            item.flash_price = fp
            item.discount_percent = pct
            data.pop("flash_price", None)
            data.pop("discount_percent", None)

        for key, val in data.items():
            setattr(item, key, val)

        refresh_runtime = any(key in data for key in ("flash_quantity", "is_active"))
        self.db.commit()
        self.db.refresh(item)
        if refresh_runtime:
            if item.is_active and item.slot.is_active and item.slot.campaign.is_active:
                self._warmup_item_redis(item, item.slot.end_at)
            else:
                FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        return self._build_item_response(item)

    def set_slot_items_active(
        self, slot_id: int, is_active: bool
    ) -> FlashSaleSlotItemsActiveResult:
        # 1. Bat hoac tat toan bo mat hang trong khung gio.
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)

        if is_active and slot.is_active and slot.campaign.is_active:
            product_ids = sorted({item.product_id for item in slot.items})
            if product_ids:
                list(
                    self.db.scalars(
                        select(Product)
                        .where(Product.product_id.in_(product_ids))
                        .order_by(Product.product_id)
                        .with_for_update()
                    ).all()
                )
        items = (
            self.db.query(FlashSaleItem)
            .filter(FlashSaleItem.slot_id == slot_id)
            .with_for_update()
            .all()
        )
        total = len(items)
        if is_active and slot.is_active and slot.campaign.is_active:
            self._assert_schedule_available(
                [i.product_id for i in items], slot.start_at, slot.end_at, slot.slot_id
            )
        already_in_target = sum(item.is_active == is_active for item in items)
        changed = total - already_in_target
        for item in items:
            item.is_active = is_active
        self.db.commit()
        for item in items:
            if is_active and slot.is_active and slot.campaign.is_active:
                self._warmup_item_redis(item, slot.end_at)
            else:
                FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)

        return FlashSaleSlotItemsActiveResult(
            total=total,
            changed=changed,
            already_in_target=already_in_target,
        )

    def delete_item(self, item_id: int) -> None:
        # 1. Xoa mat hang Flash Sale sau khi kiem tra don hang.
        item = self.repo.get_item_by_id(item_id)
        if not item:
            raise NotFoundException("Sản phẩm Flash Sale", item_id)
        if item.flash_sold > 0:
            raise AppException(
                status_code=409,
                message="Không thể xóa sản phẩm đã phát sinh đơn hàng Flash Sale",
                error_code="ITEM_HAS_ORDERS",
            )
        FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        self.db.delete(item)
        self.db.commit()

    def warmup_slot_to_redis(self, slot_id: int) -> int:
        # 1. Nap cac mat hang dang bat cua khung gio vao Redis.
        """Warm-up toàn bộ item trong 1 khung giờ lên Redis."""
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)
        if not slot.is_active or not slot.campaign.is_active:
            return 0
        warmed = 0
        for item in slot.items:
            if item.is_active:
                self._warmup_item_redis(item, slot.end_at)
                warmed += 1
        return warmed
