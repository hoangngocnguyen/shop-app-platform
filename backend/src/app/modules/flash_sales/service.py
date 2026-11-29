import re
import unicodedata
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy.orm import Session

from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from src.app.core.pagination import PaginatedResponse
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.flash_sales.repository import FlashSaleRepository
from src.app.modules.flash_sales.schema import (
    ActiveFlashSaleResponse,
    FlashSaleCampaignCreate,
    FlashSaleCampaignDetailResponse,
    FlashSaleCampaignResponse,
    FlashSaleCampaignUpdate,
    FlashSaleItemBulkCreate,
    FlashSaleItemCreate,
    FlashSaleItemResponse,
    FlashSaleItemUpdate,
    FlashSaleSlotCreate,
    FlashSaleSlotResponse,
    FlashSaleSlotUpdate,
    ProductFlashSaleInfo,
    compute_slot_status,
)
from src.app.modules.media.cloudinary_folders import FLASH_SALE
from src.app.modules.media.service import MediaService
from src.app.modules.products.model import Product


def _slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", normalized.lower()).strip("-")
    return slug or "flash-sale"


class FlashSaleService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = FlashSaleRepository(db)

    @staticmethod
    def _to_utc(dt: datetime) -> datetime:
        return dt if dt.tzinfo else dt.replace(tzinfo=UTC)

    @staticmethod
    def _build_item_response(item: FlashSaleItem) -> FlashSaleItemResponse:
        p = item.product
        return FlashSaleItemResponse(
            flash_sale_item_id=item.flash_sale_item_id,
            slot_id=item.slot_id,
            product_id=item.product_id,
            product_name=p.product_name if p else f"Product #{item.product_id}",
            product_image=p.image_src if p else None,
            original_price=Decimal(str(p.price)) if p else Decimal("0"),
            flash_price=Decimal(str(item.flash_price)),
            discount_percent=item.discount_percent,
            flash_quantity=item.flash_quantity,
            flash_sold=item.flash_sold,
            remaining_quantity=max(0, item.flash_quantity - item.flash_sold),
            limit_per_user=item.limit_per_user,
            allow_cod=item.allow_cod,
            sort_order=item.sort_order,
            is_active=item.is_active,
        )

    @classmethod
    def _build_slot_response(
        cls, slot: FlashSaleSlot, include_items: bool = True
    ) -> FlashSaleSlotResponse:
        items_resp = (
            [cls._build_item_response(i) for i in slot.items if i.is_active]
            if include_items
            else []
        )
        return FlashSaleSlotResponse(
            slot_id=slot.slot_id,
            campaign_id=slot.campaign_id,
            title=slot.title,
            start_at=slot.start_at,
            end_at=slot.end_at,
            is_active=slot.is_active,
            status=compute_slot_status(slot.start_at, slot.end_at),
            items=items_resp,
        )

    # ==========================================================================
    # PUBLIC QUERIES
    # ==========================================================================

    def get_active_flash_sales(self) -> ActiveFlashSaleResponse:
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
            user_purchased_count=bought,
        )

    # ==========================================================================
    # ADMIN: CAMPAIGNS
    # ==========================================================================

    def list_campaigns(
        self, page: int = 1, page_size: int = 10, is_active: bool | None = None
    ) -> PaginatedResponse[FlashSaleCampaignResponse]:
        items, total = self.repo.list_campaigns(
            page=page, page_size=page_size, is_active=is_active
        )
        total_pages = max(1, (total + page_size - 1) // page_size)
        return PaginatedResponse[FlashSaleCampaignResponse](
            items=[FlashSaleCampaignResponse.model_validate(c) for c in items],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_campaign_detail(self, campaign_id: int) -> FlashSaleCampaignDetailResponse:
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)
        # Build thủ công để tránh Pydantic tự validate ORM slots
        # (FlashSaleSlotResponse.status là computed field, không có trên ORM model)
        base = FlashSaleCampaignResponse.model_validate(campaign)
        return FlashSaleCampaignDetailResponse(
            **base.model_dump(),
            slots=[self._build_slot_response(s) for s in campaign.slots],
        )

    async def create_campaign(
        self, payload: FlashSaleCampaignCreate, banner: UploadFile | None = None
    ) -> FlashSaleCampaignResponse:
        slug = payload.slug or _slugify(payload.name)
        if self.repo.get_campaign_by_slug(slug):
            slug = f"{slug}-{int(datetime.now(UTC).timestamp())}"

        banner_url: str | None = None
        banner_public_id: str | None = None
        if banner is not None:
            upload_res = await MediaService.upload_image(banner, folder=FLASH_SALE)
            banner_url = upload_res.get("url")
            banner_public_id = upload_res.get("public_id")

        campaign = FlashSaleCampaign(
            name=payload.name,
            slug=slug,
            description=payload.description,
            banner_url=banner_url,
            banner_public_id=banner_public_id,
            start_at=self._to_utc(payload.start_at),
            end_at=self._to_utc(payload.end_at),
            is_active=payload.is_active,
        )
        self.db.add(campaign)
        self.db.commit()
        self.db.refresh(campaign)
        return FlashSaleCampaignResponse.model_validate(campaign)

    async def update_campaign(
        self,
        campaign_id: int,
        payload: FlashSaleCampaignUpdate,
        banner: UploadFile | None = None,
    ) -> FlashSaleCampaignResponse:
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)

        data = payload.model_dump(exclude_unset=True)
        new_start = self._to_utc(data.get("start_at", campaign.start_at))
        new_end = self._to_utc(data.get("end_at", campaign.end_at))
        if new_end <= new_start:
            raise BadRequestException("end_at phải lớn hơn start_at")

        if "slug" in data and data["slug"] != campaign.slug:
            if self.repo.get_campaign_by_slug(data["slug"]):
                raise AppException(
                    status_code=409,
                    message="Slug chiến dịch đã tồn tại",
                    error_code="DUPLICATE_SLUG",
                )

        if banner is not None:
            old_public_id = campaign.banner_public_id
            upload_res = await MediaService.upload_image(banner, folder=FLASH_SALE)
            campaign.banner_url = upload_res.get("url")
            campaign.banner_public_id = upload_res.get("public_id")
            if old_public_id:
                await MediaService.delete_image(old_public_id)

        for key, val in data.items():
            if key in {"start_at", "end_at"} and val is not None:
                val = self._to_utc(val)
            setattr(campaign, key, val)

        self.db.commit()
        self.db.refresh(campaign)
        return FlashSaleCampaignResponse.model_validate(campaign)

    async def delete_campaign(self, campaign_id: int) -> None:
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)
        if self.repo.campaign_has_orders(campaign_id):
            raise AppException(
                status_code=409,
                message="Không thể xóa chiến dịch đã phát sinh đơn hàng. Hãy tắt trạng thái hoạt động thay thế.",
                error_code="CAMPAIGN_HAS_ORDERS",
            )
        for slot in campaign.slots:
            for item in slot.items:
                FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        if campaign.banner_public_id:
            await MediaService.delete_image(campaign.banner_public_id)
        self.db.delete(campaign)
        self.db.commit()

    # ==========================================================================
    # ADMIN: SLOTS
    # ==========================================================================

    def create_slot(
        self, campaign_id: int, payload: FlashSaleSlotCreate
    ) -> FlashSaleSlotResponse:
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)

        s_at = self._to_utc(payload.start_at)
        e_at = self._to_utc(payload.end_at)
        c_start = self._to_utc(campaign.start_at)
        c_end = self._to_utc(campaign.end_at)
        if s_at < c_start or e_at > c_end:
            raise BadRequestException(
                "Thời gian khung giờ phải nằm trong khoảng thời gian của chiến dịch"
            )
        if self.repo.has_overlapping_slot(campaign_id, s_at, e_at):
            raise AppException(
                status_code=409,
                message="Khung giờ bị chồng lấn với một khung giờ khác trong chiến dịch",
                error_code="SLOT_TIME_OVERLAP",
            )

        slot = FlashSaleSlot(
            campaign_id=campaign_id,
            title=payload.title,
            start_at=s_at,
            end_at=e_at,
            is_active=payload.is_active,
        )
        self.db.add(slot)
        self.db.commit()
        self.db.refresh(slot)
        return self._build_slot_response(slot, include_items=False)

    def update_slot(
        self, slot_id: int, payload: FlashSaleSlotUpdate
    ) -> FlashSaleSlotResponse:
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)

        data = payload.model_dump(exclude_unset=True)
        s_at = self._to_utc(data.get("start_at", slot.start_at))
        e_at = self._to_utc(data.get("end_at", slot.end_at))
        if e_at <= s_at:
            raise BadRequestException("end_at phải lớn hơn start_at")

        c_start = self._to_utc(slot.campaign.start_at)
        c_end = self._to_utc(slot.campaign.end_at)
        if s_at < c_start or e_at > c_end:
            raise BadRequestException(
                "Thời gian khung giờ phải nằm trong khoảng thời gian của chiến dịch"
            )
        if self.repo.has_overlapping_slot(
            slot.campaign_id, s_at, e_at, exclude_slot_id=slot_id
        ):
            raise AppException(
                status_code=409,
                message="Khung giờ bị chồng lấn với một khung giờ khác trong chiến dịch",
                error_code="SLOT_TIME_OVERLAP",
            )

        for key, val in data.items():
            if key in {"start_at", "end_at"} and val is not None:
                val = self._to_utc(val)
            setattr(slot, key, val)

        self.db.commit()
        self.db.refresh(slot)
        return self._build_slot_response(slot)

    def delete_slot(self, slot_id: int) -> None:
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)
        for item in slot.items:
            if item.flash_sold > 0:
                raise AppException(
                    status_code=409,
                    message="Không thể xóa khung giờ đã có sản phẩm được bán",
                    error_code="SLOT_HAS_ORDERS",
                )
        for item in slot.items:
            FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        self.db.delete(slot)
        self.db.commit()

    # ==========================================================================
    # ADMIN: ITEMS & REDIS WARM-UP
    # ==========================================================================

    def _compute_flash_price_and_discount(
        self, product_price: Decimal, flash_price: Decimal | None, discount_percent: int | None
    ) -> tuple[Decimal, int]:
        orig = Decimal(str(product_price))
        if flash_price is not None:
            fp = Decimal(str(flash_price)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if fp >= orig:
                raise BadRequestException("Giá Flash Sale phải nhỏ hơn giá gốc sản phẩm")
            pct = int(((orig - fp) / orig * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
            return fp, max(1, min(99, pct))

        assert discount_percent is not None
        fp = (orig * (Decimal(100 - discount_percent) / Decimal(100))).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if fp <= Decimal("0.00"):
            raise BadRequestException("Giá Flash Sale sau giảm phải lớn hơn 0")
        return fp, discount_percent

    def _warmup_item_redis(self, item: FlashSaleItem, slot_end_at: datetime) -> None:
        remaining = max(0, item.flash_quantity - item.flash_sold)
        user_counts = self.repo.get_all_user_counts_for_item(item.flash_sale_item_id)
        FlashSaleRedisService.warmup_item(
            flash_sale_item_id=item.flash_sale_item_id,
            remaining_stock=remaining,
            slot_end_at=slot_end_at,
            user_counts=user_counts,
        )

    def add_items_to_slot(
        self, slot_id: int, payload: FlashSaleItemBulkCreate
    ) -> list[FlashSaleItemResponse]:
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)

        existing_product_ids = {i.product_id for i in slot.items}
        created_items: list[FlashSaleItem] = []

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
        for fs_item in created_items:
            self.db.refresh(fs_item)
            self._warmup_item_redis(fs_item, slot.end_at)

        return [self._build_item_response(i) for i in created_items]

    def update_item(
        self, item_id: int, payload: FlashSaleItemUpdate
    ) -> FlashSaleItemResponse:
        item = self.repo.get_item_by_id(item_id)
        if not item:
            raise NotFoundException("Sản phẩm Flash Sale", item_id)

        data = payload.model_dump(exclude_unset=True)
        if "flash_quantity" in data:
            new_qty = data["flash_quantity"]
            if new_qty < item.flash_sold:
                raise BadRequestException(
                    f"flash_quantity ({new_qty}) không được nhỏ hơn số lượng đã bán ({item.flash_sold})"
                )
            if item.product and new_qty > item.product.quantity + item.flash_sold:
                raise BadRequestException(
                    f"flash_quantity vượt quá tồn kho hiện tại của sản phẩm"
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

        self.db.commit()
        self.db.refresh(item)
        self._warmup_item_redis(item, item.slot.end_at)
        return self._build_item_response(item)

    def delete_item(self, item_id: int) -> None:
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
        """Warm-up toàn bộ item trong 1 khung giờ lên Redis."""
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)
        warmed = 0
        for item in slot.items:
            if item.is_active:
                self._warmup_item_redis(item, slot.end_at)
                warmed += 1
        return warmed
