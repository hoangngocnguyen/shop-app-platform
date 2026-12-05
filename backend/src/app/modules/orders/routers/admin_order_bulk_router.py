from datetime import datetime
from uuid import UUID
from fastapi import (
    BackgroundTasks,
    Depends,
    status,
)
from sqlalchemy.orm import (
    Session,
    joinedload,
)
from src.app.core.database import get_db
from src.app.core.deps import get_current_user_id
from src.app.core.response import (
    ApiResponse,
    success_response,
)
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.emails.protocol import IEmailSender
from src.app.modules.orders.model import (
    Order,
    OrderDetail,
)
from src.app.modules.orders.order_utils import (
    get_order_address,
    get_order_email_items,
)
from src.app.modules.orders.schemas.order_requests import BulkOrderActionRequest
from src.app.modules.orders.schemas.order_responses import BulkOrderActionResponse
from src.app.modules.orders.services.admin_order_service import AdminOrderService
from src.app.modules.orders.services.admin_order_dependencies import get_admin_order_service


from src.app.modules.orders.routers.admin_order_base import create_admin_order_router

router = create_admin_order_router()


@router.patch(
    "/confirm",
    response_model=ApiResponse[BulkOrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Xác nhận hàng loạt đơn hàng (Admin)",
    description=(
        "Chuyển trạng thái các đơn hàng từ PENDING sang PROCESSING. "
        "Nhận vào một mảng order_ids (1 hoặc nhiều phần tử). "
        "Nếu phương thức thanh toán là chuyển khoản QR (BANK_TRANSFER), tự động chuyển payment_status = PAID. "
        "Ghi nhật ký order_logs tương ứng."
    ),
)
def confirm_orders_bulk(
    payload: BulkOrderActionRequest,
    current_admin_id: UUID = Depends(get_current_user_id),
    service: AdminOrderService = Depends(get_admin_order_service),
) -> ApiResponse[BulkOrderActionResponse]:
    """Endpoint xác nhận đơn hàng hàng loạt."""
    result = service.confirm_orders(
        admin_id=current_admin_id,
        order_ids=payload.order_ids,
        note=payload.note,
    )
    return success_response(
        data=result,
        message=f"Đã xử lý xác nhận cho {result.total_requested} đơn hàng (Thành công: {result.success_count}, Thất bại: {result.failure_count})",
    )

@router.patch(
    "/shipping",
    response_model=ApiResponse[BulkOrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Chuyển hàng loạt đơn hàng sang vận chuyển (Admin)",
    description=(
        "Chuyển trạng thái các đơn hàng từ PROCESSING sang SHIPPING. "
        "Nhận vào một mảng order_ids (1 hoặc nhiều phần tử). "
        "Ghi nhật ký order_logs tương ứng."
    ),
)
def start_shipping_orders_bulk(
    payload: BulkOrderActionRequest,
    background_tasks: BackgroundTasks,
    current_admin_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: AdminOrderService = Depends(get_admin_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[BulkOrderActionResponse]:
    """Endpoint chuyển sang giao hàng hàng loạt."""
    result = service.start_shipping_orders(
        admin_id=current_admin_id,
        order_ids=payload.order_ids,
        note=payload.note,
    )
    successful_order_ids = [item.order_id for item in result.results if item.success]
    if successful_order_ids:
        orders = (
            db.query(Order)
            .options(
                joinedload(Order.user),
                joinedload(Order.order_details).joinedload(OrderDetail.product),
            )
            .filter(Order.order_id.in_(successful_order_ids))
            .all()
        )
        for order in orders:
            if order.user and order.user.email:
                email_sender.send_order_shipping(
                    to_email=str(order.user.email),
                    customer_name=order.user.name or "Quý khách",
                    order_code=order.order_id,
                    tracking_code=None,
                    shipping_address=get_order_address(order),
                    total_amount=f"{order.total:,.0f}",
                    items=get_order_email_items(order),
                    background_tasks=background_tasks,
                )
    return success_response(
        data=result,
        message=f"Đã xử lý chuyển vận chuyển cho {result.total_requested} đơn hàng (Thành công: {result.success_count}, Thất bại: {result.failure_count})",
    )

@router.patch(
    "/delivered",
    response_model=ApiResponse[BulkOrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Xác nhận hàng loạt đơn hàng đã giao thành công (Admin)",
    description=(
        "Chuyển trạng thái các đơn hàng từ SHIPPING sang DELIVERED. "
        "Nhận vào một mảng order_ids (1 hoặc nhiều phần tử). "
        "Tự động cập nhật delivered_at = now(). "
        "Đối với đơn COD hoặc chưa thanh toán, tự động chuyển payment_status = PAID. "
        "Ghi nhật ký order_logs tương ứng."
    ),
)
def complete_delivery_orders_bulk(
    payload: BulkOrderActionRequest,
    background_tasks: BackgroundTasks,
    current_admin_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: AdminOrderService = Depends(get_admin_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[BulkOrderActionResponse]:
    """Endpoint xác nhận đã giao hàng hàng loạt."""
    result = service.complete_delivery_orders(
        admin_id=current_admin_id,
        order_ids=payload.order_ids,
        note=payload.note,
    )
    successful_order_ids = [item.order_id for item in result.results if item.success]
    if successful_order_ids:
        orders = (
            db.query(Order)
            .options(
                joinedload(Order.user),
                joinedload(Order.order_details).joinedload(OrderDetail.product),
            )
            .filter(Order.order_id.in_(successful_order_ids))
            .all()
        )
        delivered_str = datetime.now().strftime("%d/%m/%Y %H:%M")
        for order in orders:
            if order.user and order.user.email:
                email_sender.send_order_delivered(
                    to_email=str(order.user.email),
                    customer_name=order.user.name or "Quý khách",
                    order_code=order.order_id,
                    delivered_at=delivered_str,
                    total_amount=f"{order.total:,.0f}",
                    items=get_order_email_items(order),
                    background_tasks=background_tasks,
                )
    return success_response(
        data=result,
        message=f"Đã xử lý xác nhận giao hàng cho {result.total_requested} đơn hàng (Thành công: {result.success_count}, Thất bại: {result.failure_count})",
    )
