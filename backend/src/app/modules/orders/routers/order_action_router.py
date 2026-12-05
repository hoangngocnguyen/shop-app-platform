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
from src.app.modules.orders.order_utils import get_order_email_items
from src.app.modules.orders.schemas.order_requests import CancelOrderRequest
from src.app.modules.orders.schemas.order_responses import OrderActionResponse
from src.app.modules.orders.services.order_service import OrderService
from src.app.modules.users.model import User
from src.app.modules.orders.services.order_dependencies import get_order_service


from src.app.modules.orders.routers.order_base import create_order_router

router = create_order_router()


@router.patch(
    "/{order_id}/complete",
    response_model=ApiResponse[OrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Xác nhận đã nhận hàng",
    description="Xác nhận đã nhận hàng từ người dùng (Chuyển sang COMPLETED).",
)
def complete_order(
    order_id: str = Path(..., description="ID của đơn hàng cần xác nhận hoàn thành"),
    current_user_id: UUID = Depends(get_current_user_id),
    service: OrderService = Depends(get_order_service),
) -> ApiResponse[OrderActionResponse]:
    """Endpoint xác nhận nhận hàng."""
    result = service.complete_order(user_id=current_user_id, order_id=order_id)
    return success_response(
        data=result,
        message="Xác nhận nhận hàng thành công",
    )

@router.patch(
    "/{order_id}/cancel",
    response_model=ApiResponse[OrderActionResponse],
    status_code=status.HTTP_200_OK,
    summary="Khách hàng hủy đơn hàng (kèm Reason Catalog)",
    description=(
        "Khách hàng hủy đơn hàng yêu cầu gửi kèm mã lý do hủy (reason_code) từ Reason Catalog:\n"
        "- CHANGE_OF_MIND: Đổi ý / Không còn nhu cầu mua nữa\n"
        "- CHANGE_SHIPPING_ADDRESS: Muốn thay đổi địa chỉ nhận hàng hoặc SĐT\n"
        "- FOUND_BETTER_PRICE: Tìm thấy sản phẩm giá tốt hơn ở nơi khác\n"
        "- CHANGE_PAYMENT_METHOD: Muốn đổi phương thức thanh toán\n"
        "- OTHER: Lý do khác (yêu cầu điền chi tiết vào trường custom_reason)\n"
        "Hệ thống sẽ kiểm tra trạng thái (PENDING/PROCESSING), hoàn trả tồn kho và lưu audit log."
    ),
)
def cancel_order(
    payload: CancelOrderRequest,
    order_id: str = Path(..., description="ID của đơn hàng cần hủy"),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    current_user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: OrderService = Depends(get_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[OrderActionResponse]:
    """Endpoint khách hàng hủy đơn hàng."""
    result = service.cancel_order(
        user_id=current_user_id,
        order_id=order_id,
        request=payload,
    )

    user = db.query(User).filter(User.user_id == current_user_id).first()
    if user and user.email:
        order = (
            db.query(Order)
            .options(joinedload(Order.order_details).joinedload(OrderDetail.product))
            .filter(Order.order_id == order_id)
            .first()
        )
        reason_desc = payload.custom_reason or payload.reason_code.value
        if order:
            email_sender.send_order_cancelled(
                to_email=str(user.email),
                customer_name=user.name or "Quý khách",
                order_code=order_id,
                cancel_reason=reason_desc,
                total_amount=f"{order.total:,.0f}",
                items=get_order_email_items(order),
                background_tasks=background_tasks,
            )

    return success_response(
        data=result,
        message="Hủy đơn hàng thành công",
    )
