from uuid import UUID

from fastapi import BackgroundTasks, Depends, Path, status
from sqlalchemy.orm import Session, joinedload

from src.app.core.database import get_db
from src.app.core.deps import get_current_user_id
from src.app.core.response import ApiResponse, success_response
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.emails.protocol import IEmailSender
from src.app.modules.orders.enums.order_enums import CANCEL_REASON_TEXT
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.orders.order_utils import get_order_email_items
from src.app.modules.orders.schemas.order_requests import AdminCancelOrderRequest
from src.app.modules.orders.schemas.order_responses import OrderActionResponse
from src.app.modules.orders.services.admin_order_dependencies import get_admin_order_service
from src.app.modules.orders.services.admin_order_service import AdminOrderService
from src.app.modules.orders.routers.admin_order_base import create_admin_order_router

router = create_admin_order_router()


@router.patch(
    "/{order_id}/cancel",
    response_model=ApiResponse[OrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Admin / Shop hủy đơn hàng",
    description=(
        "Dành cho nhân viên quản trị hoặc chủ shop hủy đơn hàng theo danh mục lý do Admin:\n"
        "- OUT_OF_STOCK: Hết hàng trong kho\n"
        "- WRONG_PRICE_OR_INFO: Bị sai thông tin giá / mô tả sản phẩm\n"
        "- CUSTOMER_REQUESTED: Khách hàng gọi điện nhờ hủy hộ\n"
        "- SUSPICIOUS_ORDER: Đơn hàng có dấu hiệu ảo / gian lận\n"
        "- OTHER: Lý do khác"
    ),
)
def cancel_order_by_admin(
    payload: AdminCancelOrderRequest,
    order_id: str = Path(..., description="ID của đơn hàng cần hủy"),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    current_admin_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: AdminOrderService = Depends(get_admin_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[OrderActionResponse]:
    result = service.admin_cancel_order(
        admin_id=current_admin_id,
        order_id=order_id,
        request=payload,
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
        reason = payload.custom_reason or CANCEL_REASON_TEXT[payload.reason_code.value]
        email_sender.send_order_cancelled(
            to_email=str(order.user.email),
            customer_name=order.user.name or "Quý khách",
            order_code=order_id,
            cancel_reason=reason,
            total_amount=f"{order.total:,.0f}",
            items=get_order_email_items(order),
            background_tasks=background_tasks,
        )

    return success_response(data=result, message="Admin hủy đơn hàng thành công")
