from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import and_, case, func, select, update
from sqlalchemy.orm import Session, joinedload, selectinload

from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.orders.enums.order_enums import OrderStatus, PaymentStatus
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.products.model import Product


class FlashSaleRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # ==========================================================================
    # CAMPAIGNS
    # ==========================================================================

    def get_campaign_by_id(self, campaign_id: int) -> FlashSaleCampaign | None:
        stmt = (
            select(FlashSaleCampaign)
            .where(FlashSaleCampaign.campaign_id == campaign_id)
            .options(
                selectinload(FlashSaleCampaign.slots)
                .selectinload(FlashSaleSlot.items)
                .joinedload(FlashSaleItem.product)
            )
        )
        return self.db.scalar(stmt)

    def get_campaign_by_slug(self, slug: str) -> FlashSaleCampaign | None:
        return self.db.scalar(
            select(FlashSaleCampaign).where(FlashSaleCampaign.slug == slug)
        )

    def list_campaigns(
        self,
        page: int = 1,
        page_size: int = 10,
        is_active: bool | None = None,
        time_filter: str | None = None,
        search: str | None = None,
    ) -> tuple[list[FlashSaleCampaign], int]:
        stmt = select(FlashSaleCampaign)
        count_stmt = select(func.count(FlashSaleCampaign.campaign_id))
        now = datetime.now(UTC)
        if search:
            stmt = stmt.where(FlashSaleCampaign.name.ilike(f"%{search.strip()}%"))
            count_stmt = count_stmt.where(
                FlashSaleCampaign.name.ilike(f"%{search.strip()}%")
            )
        if is_active is not None:
            stmt = stmt.where(FlashSaleCampaign.is_active == is_active)
            count_stmt = count_stmt.where(FlashSaleCampaign.is_active == is_active)
        # Lấy trạng thái thời gian của chiến dịch
        if time_filter == "upcoming":
            condition = FlashSaleCampaign.start_at > now
        elif time_filter == "ongoing":
            condition = and_(
                FlashSaleCampaign.start_at <= now, FlashSaleCampaign.end_at > now
            )
        elif time_filter == "ended":
            condition = FlashSaleCampaign.end_at <= now
        else:
            condition = None
        if condition is not None:
            stmt = stmt.where(condition)
            count_stmt = count_stmt.where(condition)
        total = self.db.scalar(count_stmt) or 0
        items = list(
            self.db.scalars(
                stmt.order_by(
                    FlashSaleCampaign.start_at.desc(),
                    FlashSaleCampaign.campaign_id.desc(),
                )
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return items, int(total)

    def campaign_has_orders(self, campaign_id: int) -> bool:
        stmt = (
            select(OrderDetail.order_detail_id)
            .join(
                FlashSaleItem,
                OrderDetail.flash_sale_item_id == FlashSaleItem.flash_sale_item_id,
            )
            .join(FlashSaleSlot, FlashSaleItem.slot_id == FlashSaleSlot.slot_id)
            .where(FlashSaleSlot.campaign_id == campaign_id)
            .limit(1)
        )
        return self.db.scalar(stmt) is not None

    def slot_has_orders(self, slot_id: int) -> bool:
        stmt = (
            select(OrderDetail.order_detail_id)
            .join(
                FlashSaleItem,
                OrderDetail.flash_sale_item_id == FlashSaleItem.flash_sale_item_id,
            )
            .where(FlashSaleItem.slot_id == slot_id)
            .limit(1)
        )
        return self.db.scalar(stmt) is not None

    # ==========================================================================
    # SLOTS
    # ==========================================================================

    def get_slot_by_id(self, slot_id: int) -> FlashSaleSlot | None:
        stmt = (
            select(FlashSaleSlot)
            .where(FlashSaleSlot.slot_id == slot_id)
            .options(
                joinedload(FlashSaleSlot.campaign),
                selectinload(FlashSaleSlot.items).joinedload(FlashSaleItem.product),
            )
        )
        return self.db.scalar(stmt)

    def has_overlapping_slot(
        self,
        campaign_id: int,
        start_at: datetime,
        end_at: datetime,
        exclude_slot_id: int | None = None,
    ) -> bool:
        stmt = select(FlashSaleSlot.slot_id).where(
            FlashSaleSlot.campaign_id == campaign_id,
            FlashSaleSlot.start_at < end_at,
            FlashSaleSlot.end_at > start_at,
        )
        if exclude_slot_id is not None:
            stmt = stmt.where(FlashSaleSlot.slot_id != exclude_slot_id)
        return self.db.scalar(stmt.limit(1)) is not None

    def find_product_schedule_conflicts(
        self,
        product_ids: list[int],
        start_at: datetime,
        end_at: datetime,
        exclude_slot_id: int | None = None,
        now: datetime | None = None,
    ) -> list[dict]:
        """Return enabled, non-ended deals that overlap the candidate window."""
        if not product_ids:
            return []
        cur = now or datetime.now(UTC)
        stmt = (
            select(
                FlashSaleItem, FlashSaleSlot, FlashSaleCampaign, Product.product_name
            )
            .join(FlashSaleSlot, FlashSaleItem.slot_id == FlashSaleSlot.slot_id)
            .join(
                FlashSaleCampaign,
                FlashSaleSlot.campaign_id == FlashSaleCampaign.campaign_id,
            )
            .join(Product, FlashSaleItem.product_id == Product.product_id)
            .where(
                FlashSaleItem.product_id.in_(product_ids),
                FlashSaleItem.is_active.is_(True),
                FlashSaleSlot.is_active.is_(True),
                FlashSaleCampaign.is_active.is_(True),
                FlashSaleSlot.end_at > cur,
                FlashSaleSlot.start_at < end_at,
                FlashSaleSlot.end_at > start_at,
            )
        )
        if exclude_slot_id is not None:
            stmt = stmt.where(FlashSaleSlot.slot_id != exclude_slot_id)
        return [
            {
                "product_id": item.product_id,
                "product_name": product_name,
                "campaign_id": campaign.campaign_id,
                "campaign_name": campaign.name,
                "slot_id": slot.slot_id,
                "slot_title": slot.title,
                "start_at": slot.start_at,
                "end_at": slot.end_at,
                "flash_price": item.flash_price,
            }
            for item, slot, campaign, product_name in self.db.execute(stmt).all()
        ]

    def get_active_and_upcoming_slots(
        self, now: datetime | None = None, limit_upcoming: int = 5
    ) -> tuple[list[FlashSaleSlot], list[FlashSaleSlot]]:
        cur = now or datetime.now(UTC)
        base_opts = (
            joinedload(FlashSaleSlot.campaign),
            selectinload(FlashSaleSlot.items).joinedload(FlashSaleItem.product),
        )
        active_stmt = (
            select(FlashSaleSlot)
            .join(FlashSaleCampaign)
            .where(
                FlashSaleCampaign.is_active.is_(True),
                FlashSaleSlot.is_active.is_(True),
                FlashSaleSlot.start_at <= cur,
                FlashSaleSlot.end_at > cur,
            )
            .options(*base_opts)
            .order_by(FlashSaleSlot.start_at.asc())
        )
        upcoming_stmt = (
            select(FlashSaleSlot)
            .join(FlashSaleCampaign)
            .where(
                FlashSaleCampaign.is_active.is_(True),
                FlashSaleSlot.is_active.is_(True),
                FlashSaleSlot.start_at > cur,
            )
            .options(*base_opts)
            .order_by(FlashSaleSlot.start_at.asc())
            .limit(limit_upcoming)
        )
        active = list(self.db.scalars(active_stmt).unique().all())
        upcoming = list(self.db.scalars(upcoming_stmt).unique().all())
        return active, upcoming

    # ==========================================================================
    # ITEMS & RUNTIME CHECKS
    # ==========================================================================

    def get_item_by_id(
        self, flash_sale_item_id: int, for_update: bool = False
    ) -> FlashSaleItem | None:
        stmt = (
            select(FlashSaleItem)
            .where(FlashSaleItem.flash_sale_item_id == flash_sale_item_id)
            .options(
                joinedload(FlashSaleItem.slot).joinedload(FlashSaleSlot.campaign),
                joinedload(FlashSaleItem.product),
            )
        )
        if for_update:
            stmt = stmt.with_for_update(of=FlashSaleItem)
        return self.db.scalar(stmt)

    def get_active_items_for_products(
        self,
        product_ids: list[int],
        now: datetime | None = None,
        for_update: bool = False,
        include_sold_out: bool = False,
    ) -> dict[int, FlashSaleItem]:
        """Lấy map product_id -> FlashSaleItem đang ACTIVE tại thời điểm hiện tại."""
        if not product_ids:
            return {}
        cur = now or datetime.now(UTC)
        conditions = [
            FlashSaleItem.product_id.in_(product_ids),
            FlashSaleItem.is_active.is_(True),
            FlashSaleSlot.is_active.is_(True),
            FlashSaleCampaign.is_active.is_(True),
            FlashSaleSlot.start_at <= cur,
            FlashSaleSlot.end_at > cur,
        ]
        if not include_sold_out:
            conditions.append(FlashSaleItem.flash_sold < FlashSaleItem.flash_quantity)

        stmt = (
            select(FlashSaleItem)
            .join(FlashSaleSlot, FlashSaleItem.slot_id == FlashSaleSlot.slot_id)
            .join(
                FlashSaleCampaign,
                FlashSaleSlot.campaign_id == FlashSaleCampaign.campaign_id,
            )
            .where(*conditions)
            .options(joinedload(FlashSaleItem.slot))
            .order_by(FlashSaleSlot.start_at.asc())
        )
        if for_update:
            stmt = stmt.with_for_update(of=FlashSaleItem)

        rows = list(self.db.scalars(stmt).all())
        result: dict[int, FlashSaleItem] = {}
        for row in rows:
            if row.product_id not in result:
                result[row.product_id] = row
        return result

    def get_nearest_flash_sale_for_product(
        self, product_id: int, now: datetime | None = None
    ) -> FlashSaleItem | None:
        """Lấy FlashSaleItem đang diễn ra hoặc sắp diễn ra gần nhất của 1 sản phẩm."""
        cur = now or datetime.now(UTC)
        stmt = (
            select(FlashSaleItem)
            .join(FlashSaleSlot, FlashSaleItem.slot_id == FlashSaleSlot.slot_id)
            .join(
                FlashSaleCampaign,
                FlashSaleSlot.campaign_id == FlashSaleCampaign.campaign_id,
            )
            .where(
                FlashSaleItem.product_id == product_id,
                FlashSaleItem.is_active.is_(True),
                FlashSaleSlot.is_active.is_(True),
                FlashSaleCampaign.is_active.is_(True),
                FlashSaleSlot.end_at > cur,
            )
            .options(joinedload(FlashSaleItem.slot))
            .order_by(FlashSaleSlot.start_at.asc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def get_user_purchased_count(self, flash_sale_item_id: int, user_id: UUID) -> int:
        """
        Đếm số lượng user đã mua trong flash_sale_item_id.
        Chỉ tính đơn chưa hủy và chưa thanh toán thất bại.
        """
        stmt = (
            select(func.coalesce(func.sum(OrderDetail.quantity), 0))
            .join(Order, OrderDetail.order_id == Order.order_id)
            .where(
                OrderDetail.flash_sale_item_id == flash_sale_item_id,
                Order.user_id == user_id,
                Order.status != OrderStatus.CANCELLED.value,
                Order.payment_status != PaymentStatus.FAILED.value,
            )
        )
        return int(self.db.scalar(stmt) or 0)

    def get_all_user_counts_for_item(self, flash_sale_item_id: int) -> dict[str, int]:
        """Lấy map user_id -> tổng đã mua (dùng để warm-up Redis Hash)."""
        stmt = (
            select(Order.user_id, func.sum(OrderDetail.quantity))
            .join(Order, OrderDetail.order_id == Order.order_id)
            .where(
                OrderDetail.flash_sale_item_id == flash_sale_item_id,
                Order.status != OrderStatus.CANCELLED.value,
                Order.payment_status != PaymentStatus.FAILED.value,
            )
            .group_by(Order.user_id)
        )
        return {str(uid): int(qty) for uid, qty in self.db.execute(stmt).all()}

    def atomic_increment_flash_sold(
        self, flash_sale_item_id: int, quantity: int
    ) -> bool:
        """Trừ suất Flash Sale nguyên tử trên PostgreSQL."""
        stmt = (
            update(FlashSaleItem)
            .where(
                FlashSaleItem.flash_sale_item_id == flash_sale_item_id,
                FlashSaleItem.flash_sold + quantity <= FlashSaleItem.flash_quantity,
            )
            .values(flash_sold=FlashSaleItem.flash_sold + quantity)
        )
        result = self.db.execute(stmt)
        return (result.rowcount or 0) > 0

    def restore_flash_sold(self, flash_sale_item_id: int, quantity: int) -> None:
        """Hoàn suất Flash Sale khi hủy đơn."""
        stmt = (
            update(FlashSaleItem)
            .where(FlashSaleItem.flash_sale_item_id == flash_sale_item_id)
            .values(
                flash_sold=case(
                    (
                        FlashSaleItem.flash_sold > quantity,
                        FlashSaleItem.flash_sold - quantity,
                    ),
                    else_=0,
                )
            )
        )
        self.db.execute(stmt)
