import re
import unicodedata
from datetime import UTC, datetime
from uuid import uuid4

from fastapi import UploadFile

from src.app.core.exceptions import AppException, BadRequestException, NotFoundException
from src.app.core.pagination import PaginatedResponse
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.flash_sales.schema import (
    FlashSaleCampaignClone,
    FlashSaleCampaignCreate,
    FlashSaleCampaignDetailResponse,
    FlashSaleCampaignResponse,
    FlashSaleCampaignUpdate,
)
from src.app.modules.flash_sales.services.service_base import FlashSaleServiceBase
from src.app.modules.media.cloudinary_folders import FLASH_SALE
from src.app.modules.media.service import MediaService
from src.app.modules.products.model import Product


def _slugify(text: str) -> str:
    # 1. Chuan hoa ten chien dich thanh slug dung tren URL.
    normalized = (
        unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    )
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", normalized.lower()).strip("-")
    return slug or "flash-sale"


class FlashSaleCampaignOperationsMixin(FlashSaleServiceBase):
    def list_campaigns(
        self,
        page: int = 1,
        page_size: int = 10,
        is_active: bool | None = None,
        time_filter: str | None = None,
        search: str | None = None,
    ) -> PaginatedResponse[FlashSaleCampaignResponse]:
        # 1. Lay danh sach chien dich theo bo loc va phan trang.
        items, total = self.repo.list_campaigns(
            page=page,
            page_size=page_size,
            is_active=is_active,
            time_filter=time_filter,
            search=search,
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
        # 1. Lay chi tiet chien dich, don hang va cac khung gio.
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)
        # Build thủ công để tránh Pydantic tự validate ORM slots
        # (FlashSaleSlotResponse.status là computed field, không có trên ORM model)
        base = FlashSaleCampaignResponse.model_validate(campaign)
        return FlashSaleCampaignDetailResponse(
            **base.model_dump(),
            has_orders=self.repo.campaign_has_orders(campaign_id),
            slots=[
                self._build_slot_response(s, include_inactive=True).model_copy(
                    update={"has_orders": self.repo.slot_has_orders(s.slot_id)}
                )
                for s in campaign.slots
            ],
        )

    async def create_campaign(
        self, payload: FlashSaleCampaignCreate, banner: UploadFile | None = None
    ) -> FlashSaleCampaignResponse:
        # 1. Tao chien dich va tai len banner neu duoc cung cap.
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

    def clone_campaign(
        self, campaign_id: int, payload: FlashSaleCampaignClone
    ) -> FlashSaleCampaignDetailResponse:
        # 1. Nhan ban chien dich cung khung gio va san pham da chon.
        source = self.repo.get_campaign_by_id(campaign_id)
        if not source:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)
        start_at, end_at = self._to_utc(payload.start_at), self._to_utc(payload.end_at)
        campaign = FlashSaleCampaign(
            name=payload.name,
            slug=f"{_slugify(payload.name)}-{uuid4().hex[:8]}",
            description=payload.description,
            start_at=start_at,
            end_at=end_at,
            is_active=False,
            # Banner không được tham chiếu chung vì xóa campaign có thể xóa asset.
            banner_url=None,
            banner_public_id=None,
        )
        try:
            for slot_payload in payload.slots:
                slot_start, slot_end = self._to_utc(
                    slot_payload.start_at
                ), self._to_utc(slot_payload.end_at)
                if slot_start < start_at or slot_end > end_at or slot_end <= slot_start:
                    raise BadRequestException(
                        "Khung giờ nhân bản phải nằm trong khoảng chiến dịch mới"
                    )
                if any(
                    self._to_utc(s.start_at) < slot_end
                    and self._to_utc(s.end_at) > slot_start
                    for s in campaign.slots
                ):
                    raise BadRequestException(
                        "Các khung giờ nhân bản không được chồng lấn"
                    )
                slot = FlashSaleSlot(
                    title=slot_payload.title,
                    start_at=slot_start,
                    end_at=slot_end,
                    is_active=False,
                )
                campaign.slots.append(slot)
                seen: set[int] = set()
                for item_payload in slot_payload.items:
                    if item_payload.product_id in seen:
                        raise BadRequestException(
                            f"Sản phẩm #{item_payload.product_id} bị lặp trong khung giờ"
                        )
                    seen.add(item_payload.product_id)
                    product = self.db.get(Product, item_payload.product_id)
                    if not product:
                        raise NotFoundException("Sản phẩm", item_payload.product_id)
                    if item_payload.flash_quantity > product.quantity:
                        raise BadRequestException(
                            f"Quota của '{product.product_name}' vượt tồn kho hiện tại ({product.quantity})"
                        )
                    price, pct = self._compute_flash_price_and_discount(
                        product.price,
                        item_payload.flash_price,
                        item_payload.discount_percent,
                    )
                    slot.items.append(
                        FlashSaleItem(
                            product_id=item_payload.product_id,
                            flash_price=price,
                            discount_percent=pct,
                            flash_quantity=item_payload.flash_quantity,
                            flash_sold=0,
                            limit_per_user=item_payload.limit_per_user,
                            allow_cod=item_payload.allow_cod,
                            sort_order=item_payload.sort_order,
                            is_active=False,
                        )
                    )
            self.db.add(campaign)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return self.get_campaign_detail(campaign.campaign_id)

    async def update_campaign(
        self,
        campaign_id: int,
        payload: FlashSaleCampaignUpdate,
        banner: UploadFile | None = None,
    ) -> FlashSaleCampaignResponse:
        # 1. Cap nhat chien dich va lam moi Redis khi trang thai thay doi.
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)

        # Bo qua truong form khong gui len de cap nhat mot phan khong xoa du lieu.
        # Khong chuyen doi thoi gian khi gia tri nhan duoc la None.
        data = payload.model_dump(exclude_unset=True, exclude_none=True)
        edits_campaign = bool(set(data) - {"is_active"}) or banner is not None
        if campaign.is_active and edits_campaign:
            raise BadRequestException(
                "Hãy tạm ngưng chiến dịch trước khi chỉnh sửa thông tin"
            )
        refresh_runtime = any(
            key in data for key in ("is_active", "start_at", "end_at")
        )
        if data.get("is_active") is True and not campaign.is_active:
            self._validate_campaign_activation(campaign)
        new_start = self._to_utc(data.get("start_at", campaign.start_at))
        new_end = self._to_utc(data.get("end_at", campaign.end_at))
        schedule_changed = new_start != self._to_utc(
            campaign.start_at
        ) or new_end != self._to_utc(campaign.end_at)
        if schedule_changed and self.repo.campaign_has_orders(campaign_id):
            raise AppException(
                status_code=409,
                message="Không thể thay đổi thời gian chiến dịch đã phát sinh đơn hàng",
                error_code="CAMPAIGN_HAS_ORDERS",
            )
        if new_end <= new_start:
            raise BadRequestException(
                "Thời gian kết thúc phải lớn hơn thời gian bắt đầu"
            )
        if any(
            self._to_utc(slot.start_at) < new_start
            or self._to_utc(slot.end_at) > new_end
            for slot in campaign.slots
        ):
            raise BadRequestException(
                "Thời gian chiến dịch mới phải bao phủ toàn bộ khung giờ hiện có"
            )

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
        if refresh_runtime:
            for slot in campaign.slots:
                for item in slot.items:
                    if campaign.is_active and slot.is_active and item.is_active:
                        self._warmup_item_redis(item, slot.end_at)
                    else:
                        FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        return FlashSaleCampaignResponse.model_validate(campaign)

    async def delete_campaign(self, campaign_id: int) -> None:
        # 1. Xoa chien dich sau khi kiem tra don hang lien quan.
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
