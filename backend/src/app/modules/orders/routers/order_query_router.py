from uuid import UUID
from fastapi import (
    Depends,
    Path,
    Query,
    status,
)
from src.app.core.deps import get_current_user_id
from src.app.core.response import (
    ApiResponse,
    success_response,
)
from src.app.modules.orders.catalogs import build_cancellation_reason_catalog
from src.app.modules.orders.enums.order_enums import (
    CustomerCancelReason,
    OrderStatus,
)
from src.app.modules.orders.schemas.order_responses import (
    CancellationReasonCatalogResponse,
    OrderDetailResponse,
    OrderListResponse,
)
from src.app.modules.orders.services.order_service import OrderService
from src.app.modules.orders.services.order_dependencies import get_order_service


from src.app.modules.orders.routers.order_base import create_order_router

router = create_order_router()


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
