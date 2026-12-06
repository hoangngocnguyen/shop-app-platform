from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.app.core.exceptions import AppException, BadRequestException
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.flash_sales.repository import FlashSaleRepository
from src.app.modules.flash_sales.schema import (
    FlashSaleItemResponse,
    FlashSaleSlotResponse,
    compute_slot_status,
)
from src.app.modules.products.model import Product


class FlashSaleServiceBase:
    def __init__(self, db: Session) -> None:
        # 1. Khoi tao ket noi co so du lieu va repository.
        self.db = db
        self.repo = FlashSaleRepository(db)

    @staticmethod
    def _raise_schedule_conflicts(conflicts: list[dict]) -> None:
        # 1. Tra loi loi 409 kem thong tin cac lich bi trung.
        details = [
            {
                **conflict,
                "start_at": conflict["start_at"].isoformat(),
                "end_at": conflict["end_at"].isoformat(),
                "flash_price": str(conflict["flash_price"]),
            }
            for conflict in conflicts
        ]
        raise AppException(
            status_code=409,
            message=f"Lịch Flash Sale bị trùng với {len(details)} lịch đang bật.",
            error_code="FLASH_SALE_SCHEDULE_CONFLICT",
            details={"conflicts": details},
        )

    def _assert_schedule_available(
        self,
        product_ids: list[int],
        start_at: datetime,
        end_at: datetime,
        exclude_slot_id: int | None = None,
    ) -> None:
        # 1. Khoa san pham va tu choi neu lich Flash Sale bi trung.
        ids = sorted(set(product_ids))
        if not ids:
            return
        # Khoa dong san pham theo thu tu co dinh de tranh kich hoat dong thoi.
        list(
            self.db.scalars(
                select(Product)
                .where(Product.product_id.in_(ids))
                .order_by(Product.product_id)
                .with_for_update()
            ).all()
        )
        conflicts = self.repo.find_product_schedule_conflicts(
            ids, start_at, end_at, exclude_slot_id
        )
        if conflicts:
            self._raise_schedule_conflicts(conflicts)

    def _validate_campaign_activation(self, campaign: FlashSaleCampaign) -> None:
        # 1. Kiem tra trung lich noi bo va lien chien dich truoc khi bat.
        active_slots = [s for s in campaign.slots if s.is_active]
        prior: list[tuple[int, FlashSaleSlot, FlashSaleItem]] = []
        for slot in sorted(active_slots, key=lambda s: (s.start_at, s.slot_id)):
            ids = [i.product_id for i in slot.items if i.is_active]
            self._assert_schedule_available(
                ids, slot.start_at, slot.end_at, slot.slot_id
            )
            for product_id in ids:
                current_item = next(
                    item
                    for item in slot.items
                    if item.product_id == product_id and item.is_active
                )
                for prior_id, prior_slot, prior_item in prior:
                    if (
                        product_id == prior_id
                        and prior_slot.start_at < slot.end_at
                        and prior_slot.end_at > slot.start_at
                    ):
                        product = current_item.product
                        self._raise_schedule_conflicts(
                            [
                                {
                                    "product_id": product_id,
                                    "product_name": (
                                        product.product_name
                                        if product
                                        else f"Sản phẩm #{product_id}"
                                    ),
                                    "campaign_id": campaign.campaign_id,
                                    "campaign_name": campaign.name,
                                    "slot_id": prior_slot.slot_id,
                                    "slot_title": prior_slot.title,
                                    "start_at": prior_slot.start_at,
                                    "end_at": prior_slot.end_at,
                                    "flash_price": prior_item.flash_price,
                                    "target_slot_id": slot.slot_id,
                                    "target_slot_title": slot.title,
                                    "target_start_at": slot.start_at.isoformat(),
                                    "target_end_at": slot.end_at.isoformat(),
                                }
                            ]
                        )
                prior.append((product_id, slot, current_item))

    def _validate_slot_activation(
        self,
        slot: FlashSaleSlot,
        start_at: datetime | None = None,
        end_at: datetime | None = None,
    ) -> None:
        # 1. Kiem tra lich san pham truoc khi bat khung gio.
        if not slot.campaign.is_active:
            return
        self._assert_schedule_available(
            [i.product_id for i in slot.items if i.is_active],
            start_at or slot.start_at,
            end_at or slot.end_at,
            slot.slot_id,
        )

    def _validate_item_activation(self, item: FlashSaleItem) -> None:
        # 1. Kiem tra lich san pham truoc khi bat mat hang.
        slot = item.slot
        if slot.is_active and slot.campaign.is_active:
            self._assert_schedule_available(
                [item.product_id], slot.start_at, slot.end_at, slot.slot_id
            )

    @staticmethod
    def _to_utc(dt: datetime) -> datetime:
        # 1. Chuan hoa thoi gian ve UTC de so sanh nhat quan.
        return dt if dt.tzinfo else dt.replace(tzinfo=UTC)

    @staticmethod
    def _build_item_response(item: FlashSaleItem) -> FlashSaleItemResponse:
        # 1. Chuyen mat hang ORM thanh du lieu phan hoi API.
        p = item.product
        return FlashSaleItemResponse(
            flash_sale_item_id=item.flash_sale_item_id,
            slot_id=item.slot_id,
            product_id=item.product_id,
            product_name=p.product_name if p else f"Product #{item.product_id}",
            product_image=p.image_src if p else None,
            original_price=Decimal(str(p.price)) if p else Decimal(0),
            sale_price=(
                Decimal(str(p.sale_price)) if p and p.sale_price is not None else None
            ),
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
        cls,
        slot: FlashSaleSlot,
        include_items: bool = True,
        include_inactive: bool = False,
    ) -> FlashSaleSlotResponse:
        # 1. Chuyen khung gio ORM thanh du lieu phan hoi API.
        items_resp = (
            [
                cls._build_item_response(i)
                for i in slot.items
                if include_inactive or i.is_active
            ]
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

    def _compute_flash_price_and_discount(
        self,
        product_price: Decimal,
        flash_price: Decimal | None,
        discount_percent: int | None,
    ) -> tuple[Decimal, int]:
        # 1. Tinh gia Flash Sale va phan tram giam hop le.
        orig = Decimal(str(product_price))
        if flash_price is not None:
            fp = Decimal(str(flash_price)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            if fp >= orig:
                raise BadRequestException(
                    "Giá Flash Sale phải nhỏ hơn giá gốc sản phẩm"
                )
            pct = int(
                ((orig - fp) / orig * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)
            )
            return fp, max(1, min(99, pct))

        assert discount_percent is not None
        fp = (orig * (Decimal(100 - discount_percent) / Decimal(100))).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if fp <= Decimal("0.00"):
            raise BadRequestException("Giá Flash Sale sau giảm phải lớn hơn 0")
        return fp, discount_percent

    def _warmup_item_redis(self, item: FlashSaleItem, slot_end_at: datetime) -> None:
        # 1. Dong bo ton kho va so luong mua vao Redis.
        remaining = max(0, item.flash_quantity - item.flash_sold)
        user_counts = self.repo.get_all_user_counts_for_item(item.flash_sale_item_id)
        FlashSaleRedisService.warmup_item(
            flash_sale_item_id=item.flash_sale_item_id,
            remaining_stock=remaining,
            slot_end_at=slot_end_at,
            user_counts=user_counts,
        )
