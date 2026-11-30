import asyncio
import logging
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from src.app.core.database import SessionLocal
from src.app.modules.orders.enums.order_enums import (
    CancelledByType,
    OrderStatus,
    PaymentStatus,
)
from src.app.modules.orders.model import Order
from src.app.modules.orders.repositories.repository import OrderRepository

logger = logging.getLogger(__name__)


def cancel_expired_flash_sale_orders(db: Session, now: datetime | None = None) -> int:
    """
    Quét và tự động hủy các đơn hàng Flash Sale chưa thanh toán quá hạn (payment_expires_at < now).
    Hoàn trả tồn kho Product + flash_sold + Redis stock (giữ nguyên user quota để chống ngâm hàng).
    """
    cur = now or datetime.now(UTC)
    stmt = (
        select(Order)
        .options(selectinload(Order.order_details))
        .where(
            Order.status == OrderStatus.PENDING.value,
            Order.payment_status == PaymentStatus.PENDING.value,
            Order.payment_expires_at.is_not(None),
            Order.payment_expires_at < cur,
        )
        .with_for_update(skip_locked=True)
    )
    expired_orders = list(db.scalars(stmt).all())
    if not expired_orders:
        return 0

    order_repo = OrderRepository(db)
    cancelled_count = 0
    for order in expired_orders:
        order_repo.restore_inventory(order)
        order_repo.cancel_order_record(
            order=order,
            cancel_reason="Hủy đơn hàng tự động do quá thời hạn thanh toán Flash Sale (15 phút)",
            cancelled_by_type=CancelledByType.SYSTEM.value,
            cancelled_by_id=None,
            cancelled_at=cur,
            log_description="Hệ thống tự động hủy đơn Flash Sale do quá hạn thanh toán 15 phút",
        )
        cancelled_count += 1

    return cancelled_count


async def flash_sale_expiry_loop(interval_seconds: int = 60) -> None:
    """Background loop chạy định kỳ mỗi 60s để hủy đơn Flash Sale quá hạn thanh toán."""
    while True:
        try:
            with SessionLocal() as db:
                count = cancel_expired_flash_sale_orders(db)
                if count > 0:
                    logger.info("Auto-cancelled %d expired Flash Sale order(s)", count)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Flash Sale expiry scheduler error: %s", exc)
        await asyncio.sleep(interval_seconds)
