from decimal import Decimal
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
from src.app.core.config import settings
from src.app.core.database import get_db
from src.app.core.deps import get_current_user_id
from src.app.core.response import (
    ApiResponse,
    success_response,
)
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.emails.protocol import IEmailSender
from src.app.modules.emails.schema import EmailItemSummary
from src.app.modules.orders.model import (
    Order,
    OrderDetail,
)
from src.app.modules.orders.schemas.order_requests import CreateOrderRequest
from src.app.modules.orders.schemas.order_responses import OrderCreateResponse
from src.app.modules.orders.services.order_service import OrderService
from src.app.modules.users.model import User
from src.app.modules.orders.services.order_dependencies import get_order_service


from src.app.modules.orders.routers.order_base import create_order_router

router = create_order_router()


@router.post(
    "",
    response_model=ApiResponse[OrderCreateResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Tạo đơn hàng mới",
    description=(
        "Tạo đơn hàng chính thức từ snapshot checkout, địa chỉ nhận hàng và PTTT. "
        "Server kiểm tra chéo lại tồn kho và giá hiện tại trong Database một lần nữa "
        "để ngăn chặn thay đổi giá (409) hoặc hết hàng (409). Với checkout CART, "
        "server xóa các dòng cart đã chọn trong cùng transaction tạo đơn và trừ kho."
    ),
)
def create_order(
    payload: CreateOrderRequest,
    background_tasks: BackgroundTasks,
    current_user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: OrderService = Depends(get_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[OrderCreateResponse]:
    """Endpoint tạo đơn hàng mới."""
    result = service.create_order(
        user_id=current_user_id,
        request=payload,
    )

    # Gửi email xác nhận đặt hàng thành công tới khách hàng
    user = db.query(User).filter(User.user_id == current_user_id).first()
    if user and user.email:
        order = (
            db.query(Order)
            .options(joinedload(Order.order_details).joinedload(OrderDetail.product))
            .filter(Order.order_id == result.order_id)
            .first()
        )
        items: list[EmailItemSummary] = []
        if order and order.order_details:
            for detail in order.order_details:
                p_name = (
                    detail.product.product_name
                    if detail.product and detail.product.product_name
                    else f"Sản phẩm #{detail.product_id}"
                )
                unit_price = Decimal(str(detail.price))
                items.append(
                    EmailItemSummary(
                        product_name=p_name,
                        variant_info=None,
                        quantity=detail.quantity,
                        unit_price=unit_price,
                        subtotal=unit_price * detail.quantity,
                    )
                )

        payment_url = None
        if result.payment_method == "VNPAY":
            payment_url = f"{settings.FRONTEND_URL}/payment?orderId={result.order_id}"

        email_sender.send_order_placed(
            to_email=str(user.email),
            customer_name=user.name or "Quý khách",
            order_code=result.order_id,
            items=items,
            total_amount=f"{result.total:,.0f}",
            payment_method=result.payment_method,
            payment_url=payment_url,
            background_tasks=background_tasks,
        )

    return success_response(
        data=result,
        message="Tạo đơn hàng thành công",
    )
