"""
FastAPI Router cho module Quản lý Đơn hàng (Order Management & Cancellation).
Cung cấp các Endpoint bọc ApiResponse chuẩn hóa toàn dự án:
- POST  /api/v1/orders                     (Tạo đơn hàng mới)
- GET   /api/v1/orders                     (Lấy lịch sử đơn hàng phân trang, tìm kiếm, lọc)
- GET   /api/v1/orders/{order_id}          (Xem chi tiết đơn hàng, snapshot, nhật ký, thông tin hủy)
- PATCH /api/v1/orders/{order_id}/complete (Xác nhận đã nhận hàng -> COMPLETED)
- PATCH /api/v1/orders/{order_id}/cancel   (Khách hàng hủy đơn kèm mã lý do chuẩn Reason Catalog)
- POST  /api/v1/orders/{order_id}/reorder  (Khởi tạo snapshot mua lại từ đơn cũ)
"""

from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Path, Query, status
from redis.exceptions import RedisError
from sqlalchemy.orm import Session, joinedload

from src.app.core.config import settings
from src.app.core.database import get_db
from src.app.core.deps import get_current_user_id
from src.app.core.exceptions import AppException
from src.app.core.redis import get_redis_client
from src.app.core.response import ApiResponse, success_response
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.emails.protocol import IEmailSender
from src.app.modules.emails.schema import EmailItemSummary
from src.app.modules.orders.catalogs import build_cancellation_reason_catalog
from src.app.modules.orders.enums.order_enums import CustomerCancelReason, OrderStatus
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.orders.order_utils import get_order_email_items
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.schemas.checkout_schema import CheckoutPreviewResponse
from src.app.modules.orders.schemas.order_requests import (
    CancelOrderRequest,
    CreateOrderRequest,
)
from src.app.modules.orders.schemas.order_responses import (
    CancellationReasonCatalogResponse,
    OrderActionResponse,
    OrderCreateResponse,
    OrderDetailResponse,
    OrderListResponse,
)
from src.app.modules.orders.services.checkout_service import CheckoutService
from src.app.modules.orders.services.order_service import OrderService
from src.app.modules.users.model import User

router = APIRouter(prefix="/orders", tags=["Order Management"])


def get_order_service(db: Session = Depends(get_db)) -> OrderService:
    """Dependency injection khởi tạo OrderService."""
    repository = OrderRepository(db)
    return OrderService(repository)


def get_checkout_service(db: Session = Depends(get_db)) -> CheckoutService:
    """Dependency injection khởi tạo CheckoutService."""
    repository = OrderRepository(db)
    return CheckoutService(repository)


@router.get(
    "/cancellation-reasons",
    response_model=ApiResponse[CancellationReasonCatalogResponse],
    status_code=status.HTTP_200_OK,
    summary="Lấy danh sách lý do khách hàng có thể hủy đơn",
)
def get_customer_cancellation_reasons() -> (
    ApiResponse[CancellationReasonCatalogResponse]
):
    return success_response(
        data=build_cancellation_reason_catalog(list(CustomerCancelReason)),
        message="Lấy danh sách lý do hủy đơn thành công",
    )


# ==============================================================================
# 1. POST /api/v1/orders
# ==============================================================================


@router.post(
    "",
    response_model=ApiResponse[OrderCreateResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Tạo đơn hàng mới",
    description=(
        "Tạo đơn hàng chính thức từ snapshot checkout, địa chỉ nhận hàng và PTTT. "
        "Server kiểm tra chéo lại tồn kho và giá hiện tại trong Database một lần nữa "
        "để ngăn chặn thay đổi giá (409) hoặc hết hàng (409). Với checkout CART, "
        "server xóa các dòng cart đã chọn trong cùng transaction tạo đơn và trừ kho. "
        "Khi gửi lại cùng yêu cầu, dùng lại Idempotency-Key. Nếu Redis còn giữ "
        "kết quả của người dùng này, API trả lại cùng mã đơn (201)."
    ),
    responses={
        409: {
            "description": "Yêu cầu đang xử lý hoặc giỏ, giá, tồn kho đã thay đổi.",
            "content": {
                "application/json": {
                    "examples": {
                        "in_progress": {
                            "summary": "Khóa tạo đơn đang được xử lý",
                            "value": {
                                "success": False,
                                "error_code": "ORDER_IN_PROGRESS",
                                "message": "Đơn hàng đang được xử lý, vui lòng không thao tác trùng lặp.",
                                "data": None,
                                "errors": {},
                            },
                        }
                    }
                }
            },
        }
    },
)
def create_order(
    payload: CreateOrderRequest,
    background_tasks: BackgroundTasks,
    idempotency_key: str = Header(
        ...,
        alias="Idempotency-Key",
        min_length=1,
        max_length=128,
        description="Khóa định danh duy nhất cho mỗi lần tạo đơn nhằm chống gửi trùng lặp",
    ),
    current_user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    service: OrderService = Depends(get_order_service),
    email_sender: IEmailSender = Depends(get_email_sender),
) -> ApiResponse[OrderCreateResponse]:
    """Endpoint tạo đơn hàng mới (có bảo vệ Idempotency-Key qua Redis)."""
    redis_client = get_redis_client()
    idem_redis_key = f"order:idem:{current_user_id}:{idempotency_key}"
    acquired_lock = False

    if redis_client is not None:
        try:
            acquired_lock = bool(
                redis_client.set(idem_redis_key, "PROCESSING", nx=True, ex=30)
            )
            if not acquired_lock:
                cached = redis_client.get(idem_redis_key)
                if cached is None or cached == "PROCESSING":
                    raise AppException(
                        status_code=status.HTTP_409_CONFLICT,
                        error_code="ORDER_IN_PROGRESS",
                        message="Đơn hàng đang được xử lý, vui lòng không thao tác trùng lặp.",
                    )
                cached_order = OrderCreateResponse.model_validate_json(cached)
                return success_response(
                    data=cached_order,
                    message="Đơn hàng đã được tạo trước đó",
                )
        except RedisError:
            acquired_lock = False

    try:
        result = service.create_order(
            user_id=current_user_id,
            request=payload,
        )
    except Exception:
        if redis_client is not None and acquired_lock:
            try:
                redis_client.delete(idem_redis_key)
            except RedisError:
                pass
        raise

    if redis_client is not None:
        try:
            redis_client.set(idem_redis_key, result.model_dump_json(), ex=900)
        except RedisError:
            pass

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


# ==============================================================================
# 2. GET /api/v1/orders
# ==============================================================================


@router.get(
    "",
    response_model=ApiResponse[OrderListResponse],
    status_code=status.HTTP_200_OK,
    summary="Lấy danh sách lịch sử đơn hàng của người dùng",
    description=(
        "Lấy danh sách lịch sử đơn hàng của người dùng hiện tại (hỗ trợ phân trang và lọc). "
        "Có thể lọc theo orderStatus (PENDING, PROCESSING, SHIPPING, DELIVERED, COMPLETED, CANCELLED, RETURNED), "
        "tìm kiếm search theo mã đơn hàng hoặc tên sản phẩm."
    ),
)
def get_orders(
    orderStatus: OrderStatus | None = Query(
        default=None,
        description="Lọc theo trạng thái đơn hàng",
    ),
    search: str | None = Query(
        default="",
        description="Tìm kiếm theo mã đơn hàng hoặc tên sản phẩm",
    ),
    page: int = Query(
        default=1,
        ge=1,
        description="Số trang hiện tại (bắt đầu từ 1)",
    ),
    page_size: int = Query(
        default=10,
        ge=1,
        le=100,
        description="Số lượng đơn hàng hiển thị trên mỗi trang (1 - 100)",
    ),
    limit: int | None = Query(
        default=None,
        ge=1,
        le=100,
        description="Bí danh limit (tương thích ngược)",
    ),
    current_user_id: UUID = Depends(get_current_user_id),
    service: OrderService = Depends(get_order_service),
) -> ApiResponse[OrderListResponse]:
    """Endpoint lấy danh sách lịch sử đơn hàng."""
    effective_page_size = limit if limit is not None else page_size
    result = service.get_orders(
        user_id=current_user_id,
        order_status=orderStatus,
        search=search,
        page=page,
        page_size=effective_page_size,
    )
    return success_response(
        data=result,
        message="Lấy danh sách đơn hàng thành công",
    )


# ==============================================================================
# 3. GET /api/v1/orders/{order_id}
# ==============================================================================


@router.get(
    "/{order_id}",
    response_model=ApiResponse[OrderDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Xem chi tiết đơn hàng",
    description="Xem chi tiết đơn hàng, snapshot địa chỉ, sản phẩm, nhật ký trạng thái và thông tin hủy đơn nếu có.",
)
def get_order_detail(
    order_id: str = Path(..., description="ID của đơn hàng cần xem chi tiết"),
    current_user_id: UUID = Depends(get_current_user_id),
    service: OrderService = Depends(get_order_service),
) -> ApiResponse[OrderDetailResponse]:
    """Endpoint xem chi tiết đơn hàng."""
    result = service.get_order_detail(user_id=current_user_id, order_id=order_id)
    return success_response(
        data=result,
        message="Lấy chi tiết đơn hàng thành công",
    )


# ==============================================================================
# 4. PATCH /api/v1/orders/{order_id}/complete
# ==============================================================================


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


# ==============================================================================
# 5. PATCH /api/v1/orders/{order_id}/cancel (KHÁCH HÀNG HỦY ĐƠN HÀNG)
# ==============================================================================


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


# ==============================================================================
# 6. POST /api/v1/orders/{order_id}/reorder
# ==============================================================================


@router.post(
    "/{order_id}/reorder",
    response_model=ApiResponse[CheckoutPreviewResponse],
    status_code=status.HTTP_200_OK,
    summary="Khởi tạo snapshot mua lại từ đơn hàng cũ",
    description=(
        "Lấy danh sách sản phẩm từ đơn hàng cũ để khởi tạo snapshot mua lại. "
        "Truy xuất đơn giá niêm yết hiện tại và kiểm tra tồn kho từ Database, "
        "trả về snapshot CheckoutPreviewResponse."
    ),
)
def reorder_past_order(
    order_id: str = Path(..., description="ID của đơn hàng cũ cần mua lại"),
    current_user_id: UUID = Depends(get_current_user_id),
    service: CheckoutService = Depends(get_checkout_service),
) -> ApiResponse[CheckoutPreviewResponse]:
    """Endpoint mua lại đơn hàng cũ."""
    result = service.reorder(user_id=current_user_id, order_id=order_id)
    return success_response(
        data=result,
        message="Khởi tạo snapshot mua lại từ đơn hàng cũ thành công",
    )
