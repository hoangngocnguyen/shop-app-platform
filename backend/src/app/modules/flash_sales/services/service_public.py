from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select

from src.app.core.config import settings
from src.app.core.exceptions import NotFoundException
from src.app.core.pagination import PaginatedResponse
from src.app.modules.flash_sales.schema import (
    ActiveFlashSaleResponse,
    FlashSaleItemResponse,
    ProductFlashSaleInfo,
    compute_slot_status,
)
from src.app.modules.flash_sales.services.service_base import FlashSaleServiceBase
from src.app.modules.products.model import Product


class FlashSalePublicQueriesMixin(FlashSaleServiceBase):
    def get_active_flash_sales(self) -> ActiveFlashSaleResponse:
        # 1. Lay cac khung gio Flash Sale dang dien ra va sap dien ra.
        now = datetime.now(UTC)
        active_slots, upcoming_slots = self.repo.get_active_and_upcoming_slots(now=now)
        return ActiveFlashSaleResponse(
            server_time=now,
            active_slots=[self._build_slot_response(s) for s in active_slots],
            upcoming_slots=[self._build_slot_response(s) for s in upcoming_slots],
        )

    def get_slot_items_paginated(
        self, slot_id: int, page: int = 1, page_size: int = 20
    ) -> PaginatedResponse[FlashSaleItemResponse]:
        # 1. Lay danh sach mat hang cua khung gio theo trang.
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot or not slot.is_active or not slot.campaign.is_active:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)

        active_items = [self._build_item_response(i) for i in slot.items if i.is_active]
        total = len(active_items)
        start = (page - 1) * page_size
        paged = active_items[start : start + page_size]
        total_pages = max(1, (total + page_size - 1) // page_size)
        return PaginatedResponse[FlashSaleItemResponse](
            items=paged,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_product_flash_sale_info(
        self, product_id: int, user_id: UUID | None = None
    ) -> ProductFlashSaleInfo | None:
        # 1. Lay thong tin Flash Sale va so luong nguoi dung da mua.
        item = self.repo.get_nearest_flash_sale_for_product(product_id)
        if not item:
            return None
        slot = item.slot
        bought = (
            self.repo.get_user_purchased_count(item.flash_sale_item_id, user_id)
            if user_id
            else 0
        )
        return ProductFlashSaleInfo(
            flash_sale_item_id=item.flash_sale_item_id,
            slot_id=item.slot_id,
            status=compute_slot_status(slot.start_at, slot.end_at),
            start_at=slot.start_at,
            end_at=slot.end_at,
            flash_price=Decimal(str(item.flash_price)),
            discount_percent=item.discount_percent,
            flash_quantity=item.flash_quantity,
            flash_sold=item.flash_sold,
            remaining_quantity=max(0, item.flash_quantity - item.flash_sold),
            limit_per_user=item.limit_per_user,
            allow_cod=item.allow_cod,
            payment_timeout_minutes=settings.FLASH_SALE_PAYMENT_TIMEOUT_MINUTES,
            user_purchased_count=bought,
        )

    def get_slot_product_candidates(
        self,
        slot_id: int,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> PaginatedResponse[dict]:
        # 1. Tim san pham co the them va kem thong tin lich trung.
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)
        query = select(Product)
        if search and search.strip():
            query = query.where(Product.product_name.ilike(f"%{search.strip()}%"))
        count = self.db.scalar(select(func.count()).select_from(query.subquery())) or 0
        products = list(
            self.db.scalars(
                query.order_by(Product.product_id)
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        existing = {item.product_id for item in slot.items}
        active_target = slot.is_active and slot.campaign.is_active
        conflicts = (
            self.repo.find_product_schedule_conflicts(
                [p.product_id for p in products],
                slot.start_at,
                slot.end_at,
                exclude_slot_id=slot_id,
            )
            if active_target
            else []
        )
        conflict_map: dict[int, list[dict]] = {}
        for conflict in conflicts:
            conflict_map.setdefault(conflict["product_id"], []).append(conflict)
        items = []
        for p in products:
            details = conflict_map.get(p.product_id, [])
            items.append(
                {
                    "product_id": p.product_id,
                    "product_name": p.product_name,
                    "price": p.price,
                    "sale_price": p.sale_price,
                    "quantity": p.quantity,
                    "image_src": p.image_src,
                    "available_to_add": p.product_id not in existing and not details,
                    "schedule_conflicts": details,
                }
            )
        return PaginatedResponse[dict](
            items=items,
            total=int(count),
            page=page,
            page_size=page_size,
            total_pages=max(1, (int(count) + page_size - 1) // page_size),
        )
