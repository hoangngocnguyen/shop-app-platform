from datetime import UTC, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import status
from sqlalchemy import and_, case, func, or_, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from src.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from src.app.core.pagination import PaginatedResponse
from src.app.modules.delivery.schemas import ShipperOrderResponse
from src.app.modules.orders.enums.order_enums import OrderStatus
from src.app.modules.orders.model import Order, OrderLog


def _to_response(order: Order) -> ShipperOrderResponse:
    address = ", ".join(
        part
        for part in (
            order.shipping_address_line,
            order.shipping_ward_name,
            order.shipping_province_name,
        )
        if part
    )
    amount_to_collect = (
        order.total
        if order.payment_method == "COD" and order.payment_status != "PAID"
        else Decimal("0.00")
    )
    return ShipperOrderResponse(
        order_id=order.order_id,
        status=OrderStatus(order.status),
        shipping_recipient_name=order.shipping_recipient_name,
        shipping_phone=order.shipping_phone,
        shipping_address=address,
        total_amount=order.total,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        amount_to_collect=amount_to_collect,
        created_at=order.order_date,
        shipping_at=order.shipping_at,
        delivered_at=order.delivered_at,
    )


def _list_orders(
    db: Session,
    *,
    status_filter: str,
    page: int,
    page_size: int,
    search: str | None,
    shipper_id: UUID | None = None,
) -> PaginatedResponse[ShipperOrderResponse]:
    query = select(Order).where(Order.status == status_filter)
    if shipper_id is None:
        query = query.where(Order.shipper_id.is_(None))
    else:
        query = query.where(Order.shipper_id == shipper_id)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.where(
            or_(
                Order.order_id.ilike(term),
                Order.shipping_address_line.ilike(term),
                Order.shipping_ward_name.ilike(term),
                Order.shipping_province_name.ilike(term),
            )
        )

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    orders = db.scalars(
        query.order_by(Order.order_date.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse[ShipperOrderResponse](
        items=[_to_response(order) for order in orders],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size if total else 1,
    )


def get_available_orders(
    db: Session, page: int, page_size: int, search: str | None
) -> PaginatedResponse[ShipperOrderResponse]:
    return _list_orders(
        db, status_filter=OrderStatus.PROCESSING.value,
        page=page, page_size=page_size, search=search,
    )


def get_my_orders(
    db: Session,
    shipper_id: UUID,
    status_filter: Literal["SHIPPING", "DELIVERED"],
    page: int,
    page_size: int,
    search: str | None,
) -> PaginatedResponse[ShipperOrderResponse]:
    return _list_orders(
        db, status_filter=status_filter, page=page, page_size=page_size,
        search=search, shipper_id=shipper_id,
    )


def _get_order_after_conflict(db: Session, order_id: str) -> Order:
    db.rollback()
    order = db.scalar(select(Order).where(Order.order_id == order_id))
    if not order:
        raise NotFoundException("Đơn hàng", order_id)
    return order


def _commit_transition(db: Session, order: Order, log: OrderLog) -> ShipperOrderResponse:
    db.add(log)
    try:
        db.commit()
        return _to_response(order)
    except SQLAlchemyError as error:
        db.rollback()
        raise AppException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            message="Không thể cập nhật trạng thái đơn hàng",
            error_code="DELIVERY_UPDATE_FAILED",
        ) from error


def pickup_order(db: Session, order_id: str, shipper_id: UUID) -> ShipperOrderResponse:
    now = datetime.now(UTC)
    changed = db.execute(
        update(Order)
        .where(
            Order.order_id == order_id,
            Order.status == OrderStatus.PROCESSING.value,
            Order.shipper_id.is_(None),
        )
        .values(
            status=OrderStatus.SHIPPING.value,
            shipper_id=shipper_id,
            shipping_at=now,
            updated_at=now,
        )
    )
    if changed.rowcount != 1:
        _get_order_after_conflict(db, order_id)
        raise AppException(
            status_code=status.HTTP_409_CONFLICT,
            message="Đơn hàng không còn ở trạng thái chờ giao hoặc đã có shipper nhận",
            error_code="ORDER_NOT_AVAILABLE",
        )

    order = db.scalar(
        select(Order)
        .where(Order.order_id == order_id)
        .execution_options(populate_existing=True)
    )
    if not order:
        raise NotFoundException("Đơn hàng", order_id)
    return _commit_transition(
        db,
        order,
        OrderLog(
            order_id=order_id,
            status=OrderStatus.SHIPPING.value,
            description="Shipper đã nhận đơn hàng đi giao",
            user_id=shipper_id,
            extra_data={
                "from_status": OrderStatus.PROCESSING.value,
                "to_status": OrderStatus.SHIPPING.value,
                "shipper_id": str(shipper_id),
            },
            log_date=now,
        ),
    )


def deliver_order(db: Session, order_id: str, shipper_id: UUID) -> ShipperOrderResponse:
    now = datetime.now(UTC)
    changed = db.execute(
        update(Order)
        .where(
            Order.order_id == order_id,
            Order.status == OrderStatus.SHIPPING.value,
            Order.shipper_id == shipper_id,
        )
        .values(
            status=OrderStatus.DELIVERED.value,
            delivered_at=now,
            payment_status=case(
                (
                    and_(Order.payment_method == "COD", Order.payment_status != "PAID"),
                    "PAID",
                ),
                else_=Order.payment_status,
            ),
            payment_date=case(
                (
                    and_(Order.payment_method == "COD", Order.payment_status != "PAID"),
                    now,
                ),
                else_=Order.payment_date,
            ),
            updated_at=now,
        )
    )
    if changed.rowcount != 1:
        order = _get_order_after_conflict(db, order_id)
        if order.status != OrderStatus.SHIPPING.value:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                message="Chỉ đơn đang giao mới được xác nhận đã giao",
                error_code="ORDER_NOT_SHIPPING",
            )
        raise ForbiddenException("Bạn không có quyền cập nhật đơn hàng này")

    order = db.scalar(
        select(Order)
        .where(Order.order_id == order_id)
        .execution_options(populate_existing=True)
    )
    if not order:
        raise NotFoundException("Đơn hàng", order_id)
    return _commit_transition(
        db,
        order,
        OrderLog(
            order_id=order_id,
            status=OrderStatus.DELIVERED.value,
            description="Shipper xác nhận đã giao đơn hàng",
            user_id=shipper_id,
            extra_data={
                "from_status": OrderStatus.SHIPPING.value,
                "to_status": OrderStatus.DELIVERED.value,
                "shipper_id": str(shipper_id),
            },
            log_date=now,
        ),
    )
