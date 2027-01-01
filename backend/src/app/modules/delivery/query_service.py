from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select, tuple_
from sqlalchemy.orm import Session

from src.app.modules.delivery.helpers import (
    VIETNAM_TZ,
    build_order_search_filter,
    get_shipper_area_pairs,
    order_with_items_options,
    to_shipper_order_out,
)
from src.app.modules.delivery.schemas import ShipperOrderOut, ShipperStatsOut
from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.model import Order


class DeliveryQueryService:
    """Truy vấn thống kê và danh sách đơn hàng cho Shipper."""

    @staticmethod
    def get_stats(db: Session, shipper_id: UUID) -> ShipperStatsOut:
        """Thống kê đơn đang giao, đơn đã giao hôm nay và tổng tiền COD đã thu trong ngày."""
        now_vn = datetime.now(VIETNAM_TZ)
        start_of_day_utc = now_vn.replace(
            hour=0, minute=0, second=0, microsecond=0
        ).astimezone(UTC)
        end_of_day_utc = start_of_day_utc + timedelta(days=1)

        shipping_count = int(
            db.scalar(
                select(func.count(Order.order_id)).where(
                    Order.shipper_id == shipper_id,
                    Order.status == OrderStatus.SHIPPING.value,
                )
            )
            or 0
        )

        delivered_today_filters = [
            Order.shipper_id == shipper_id,
            Order.status.in_(
                [OrderStatus.DELIVERED.value, OrderStatus.COMPLETED.value]
            ),
            Order.delivered_at.is_not(None),
            Order.delivered_at >= start_of_day_utc,
            Order.delivered_at < end_of_day_utc,
        ]

        delivered_today_count = int(
            db.scalar(select(func.count(Order.order_id)).where(*delivered_today_filters))
            or 0
        )

        cod_sum = db.scalar(
            select(func.coalesce(func.sum(Order.total), 0)).where(
                *delivered_today_filters,
                Order.payment_method == PaymentMethod.COD.value,
                Order.payment_status == PaymentStatus.PAID.value,
            )
        )
        cod_collected_today = Decimal(str(cod_sum or 0)).quantize(Decimal("0.01"))

        return ShipperStatsOut(
            shipping_count=shipping_count,
            delivered_today_count=delivered_today_count,
            cod_collected_today=cod_collected_today,
        )

    @staticmethod
    def get_available_orders(
        db: Session,
        q: str | None,
        page: int,
        limit: int,
        shipper_id: UUID | None = None,
        enforce_area: bool = True,
    ) -> tuple[list[ShipperOrderOut], int, bool]:
        filters: list[Any] = [
            Order.status == OrderStatus.PROCESSING.value,
            or_(
                Order.payment_method == PaymentMethod.COD.value,
                Order.payment_status == PaymentStatus.PAID.value,
            ),
        ]
        if shipper_id is not None:
            filters.append(
                or_(Order.shipper_id.is_(None), Order.shipper_id == shipper_id)
            )
        else:
            filters.append(Order.shipper_id.is_(None))

        has_assigned_areas = True
        if enforce_area and shipper_id is not None:
            area_pairs = get_shipper_area_pairs(db, shipper_id)
            if not area_pairs:
                return [], 0, False
            filters.append(
                tuple_(Order.shipping_province_code, Order.shipping_ward_code).in_(
                    area_pairs
                )
            )

        search_filter = build_order_search_filter(q)
        if search_filter is not None:
            keyword = q.strip().lstrip("#").strip() if q else ""
            search_filter = or_(
                Order.order_id.ilike(f"%{keyword}%"),
                Order.shipping_ward_name.ilike(f"%{keyword}%"),
                Order.shipping_province_name.ilike(f"%{keyword}%"),
            )
        if search_filter is not None:
            filters.append(search_filter)

        total = int(db.scalar(select(func.count(Order.order_id)).where(*filters)) or 0)
        stmt = (
            select(Order)
            .options(order_with_items_options())
            .where(*filters)
            .order_by(Order.order_date.asc())
            .offset((page - 1) * limit)
            .limit(limit)
        )
        items = list(db.scalars(stmt).all())
        return [
            to_shipper_order_out(order, include_customer_details=False)
            for order in items
        ], total, has_assigned_areas

    @staticmethod
    def get_my_orders(
        db: Session,
        shipper_id: UUID,
        status_filter: str | None,
        page: int,
        limit: int,
        q: str | None = None,
    ) -> tuple[list[ShipperOrderOut], int]:
        filters: list[Any] = [Order.shipper_id == shipper_id]
        normalized = status_filter.strip().upper() if status_filter else None
        if normalized == OrderStatus.SHIPPING.value:
            filters.append(Order.status == OrderStatus.SHIPPING.value)
        elif normalized == OrderStatus.DELIVERED.value:
            filters.append(
                Order.status.in_(
                    [OrderStatus.DELIVERED.value, OrderStatus.COMPLETED.value]
                )
            )
        elif normalized == OrderStatus.RETURNED.value:
            filters.append(Order.status == OrderStatus.RETURNED.value)
        else:
            filters.append(
                Order.status.in_(
                    [
                        OrderStatus.PROCESSING.value,
                        OrderStatus.SHIPPING.value,
                        OrderStatus.DELIVERED.value,
                        OrderStatus.COMPLETED.value,
                        OrderStatus.RETURNED.value,
                    ]
                )
            )

        search_filter = build_order_search_filter(q)
        if search_filter is not None:
            filters.append(search_filter)

        total = int(db.scalar(select(func.count(Order.order_id)).where(*filters)) or 0)
        stmt = (
            select(Order)
            .options(order_with_items_options())
            .where(*filters)
            .order_by(Order.shipping_at.desc().nullslast(), Order.order_date.desc())
            .offset((page - 1) * limit)
            .limit(limit)
        )
        items = list(db.scalars(stmt).all())
        return [to_shipper_order_out(order) for order in items], total
