from datetime import datetime
from uuid import UUID
from fastapi import (
    BackgroundTasks,
    Depends,
    Path,
    status,
)
from sqlalchemy.orm import (
    Session,
    joinedload,
)
from src.app.core.database import get_db
from src.app.core.deps import get_current_user_id
from src.app.core.exceptions import AppException
from src.app.core.response import (
    ApiResponse,
    success_response,
)
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.emails.protocol import IEmailSender
from src.app.modules.orders.enums.order_enums import OrderStatus
from src.app.modules.orders.model import (
    Order,
    OrderDetail,
)
from src.app.modules.orders.order_utils import (
    get_order_address,
    get_order_email_items,
)
from src.app.modules.orders.schemas.order_responses import OrderActionResponse
from src.app.modules.orders.services.admin_order_service import AdminOrderService
from src.app.modules.orders.services.admin_order_dependencies import get_admin_order_service


from src.app.modules.orders.routers.admin_order_base import create_admin_order_router

router = create_admin_order_router()


@router.patch(
    "/{order_id}/confirm",
    response_model=ApiResponse[OrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Xác nhận đơn lẻ đơn hàng (Admin)",
    description="Xác nhận một đơn hàng cụ thể từ PENDING sang PROCESSING.",
)
def confirm_order_single(
    order_id: str = Path(..., description="ID của đơn hàng cần xác nhận"),
    current_admin_id: UUID = Depends(get_current_user_id),
    service: AdminOrderService = Depends(get_admin_order_service),
) -> ApiResponse[OrderActionResponse]:
    """Endpoint xác nhận đơn lẻ."""
    bulk_res = service.confirm_orders(
        admin_id=current_admin_id,
        order_ids=[order_id],
    )
    if not bulk_res.results or not bulk_res.results[0].success:
        err_msg = (
            bulk_res.results[0].message
            if bulk_res.results
            else "Không thể xác nhận đơn hàng"
        )
        raise AppException(
            status_code=409, message=err_msg, error_code="INVALID_ORDER_STATE"
        )

    return success_response(
        data=OrderActionResponse(
            order_id=order_id,
            status=OrderStatus.PROCESSING,
            message=bulk_res.results[0].message,
        ),
        message="Xác nhận đơn hàng thành công",
    )

@router.patch(
    "/{order_id}/shipping",
    response_model=ApiResponse[OrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Chuyển đơn lẻ sang vận chuyển (Admin)",
    description="Chuyển một đơn hàng cụ thể từ PROCESSING sang SHIPPING.",
)
def start_shipping_order_single(
    order_id: str = Path(..., description="ID của đơn hàng cần chuyển giao"),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    current_admin_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: AdminOrderService = Depends(get_admin_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[OrderActionResponse]:
    """Endpoint chuyển vận chuyển đơn lẻ."""
    bulk_res = service.start_shipping_orders(
        admin_id=current_admin_id,
        order_ids=[order_id],
    )
    if not bulk_res.results or not bulk_res.results[0].success:
        err_msg = (
            bulk_res.results[0].message
            if bulk_res.results
            else "Không thể chuyển giao hàng"
        )
        raise AppException(
            status_code=409, message=err_msg, error_code="INVALID_ORDER_STATE"
        )

    order = (
        db.query(Order)
        .options(
            joinedload(Order.user),
            joinedload(Order.order_details).joinedload(OrderDetail.product),
        )
        .filter(Order.order_id == order_id)
        .first()
    )
    if order and order.user and order.user.email:
        email_sender.send_order_shipping(
            to_email=str(order.user.email),
            customer_name=order.user.name or "Quý khách",
            order_code=order_id,
            tracking_code=None,
            shipping_address=get_order_address(order) or "",
            total_amount=f"{order.total:,.0f}",
            items=get_order_email_items(order),
            background_tasks=background_tasks,
        )

    return success_response(
        data=OrderActionResponse(
            order_id=order_id,
            status=OrderStatus.SHIPPING,
            message=bulk_res.results[0].message,
        ),
        message="Chuyển đơn hàng sang trạng thái vận chuyển thành công",
    )

@router.patch(
    "/{order_id}/delivered",
    response_model=ApiResponse[OrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Xác nhận đơn lẻ đã giao thành công (Admin)",
    description="Xác nhận một đơn hàng cụ thể từ SHIPPING sang DELIVERED.",
)
def complete_delivery_order_single(
    order_id: str = Path(..., description="ID của đơn hàng cần xác nhận đã giao"),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    current_admin_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: AdminOrderService = Depends(get_admin_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[OrderActionResponse]:
    """Endpoint xác nhận giao thành công đơn lẻ."""
    bulk_res = service.complete_delivery_orders(
        admin_id=current_admin_id,
        order_ids=[order_id],
    )
    if not bulk_res.results or not bulk_res.results[0].success:
        err_msg = (
            bulk_res.results[0].message
            if bulk_res.results
            else "Không thể xác nhận giao hàng"
        )
        raise AppException(
            status_code=409, message=err_msg, error_code="INVALID_ORDER_STATE"
        )

    order = (
        db.query(Order)
        .options(
            joinedload(Order.user),
            joinedload(Order.order_details).joinedload(OrderDetail.product),
        )
        .filter(Order.order_id == order_id)
        .first()
    )
    if order and order.user and order.user.email:
        delivered_str = datetime.now().strftime("%d/%m/%Y %H:%M")
        email_sender.send_order_delivered(
            to_email=str(order.user.email),
            customer_name=order.user.name or "Quý khách",
            order_code=order_id,
            delivered_at=delivered_str,
            total_amount=f"{order.total:,.0f}",
            items=get_order_email_items(order),
            background_tasks=background_tasks,
        )

    return success_response(
        data=OrderActionResponse(
            order_id=order_id,
            status=OrderStatus.DELIVERED,
            message=bulk_res.results[0].message,
        ),
        message="Xác nhận giao hàng thành công",
    )

