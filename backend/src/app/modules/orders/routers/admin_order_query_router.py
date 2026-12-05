from fastapi import (
    Depends,
    Path,
    Query,
    status,
)
from src.app.core.pagination import PaginatedResponse
from src.app.core.response import (
    ApiResponse,
    success_response,
)
from src.app.modules.orders.catalogs import build_cancellation_reason_catalog
from src.app.modules.orders.enums.order_enums import (
    AdminCancelReason,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.schemas.order_responses import (
    AdminOrderDetailResponse,
    AdminOrderSummaryResponse,
    CancellationReasonCatalogResponse,
    OrderStatusCountDTO,
)
from src.app.modules.orders.services.admin_order_service import AdminOrderService
from src.app.modules.orders.services.admin_order_dependencies import get_admin_order_service


from src.app.modules.orders.routers.admin_order_base import create_admin_order_router

router = create_admin_order_router()


@router.get(
    "/statistics",
    response_model=ApiResponse[list[OrderStatusCountDTO]],
    status_code=status.HTTP_200_OK,
    summary="Thống kê số lượng đơn hàng theo từng trạng thái (Admin)",
    description="Trả về số lượng đơn hàng theo từng trạng thái (ALL, PENDING, PROCESSING, SHIPPING, DELIVERED, COMPLETED, CANCELLED, RETURNED) để hiển thị số lượng badge trên các Tabs của trang Quản lý Đơn hàng.",
)
def get_order_statistics(
    service: AdminOrderService = Depends(get_admin_order_service),
) -> ApiResponse[list[OrderStatusCountDTO]]:
    """Endpoint thống kê số lượng đơn hàng theo trạng thái."""
    stats = service.get_order_status_statistics()
    return success_response(
        data=stats,
        message="Lấy thống kê số lượng đơn hàng theo trạng thái thành công",
    )

@router.get(
    "/cancellation-reasons",
    response_model=ApiResponse[CancellationReasonCatalogResponse],
    status_code=status.HTTP_200_OK,
    summary="Lấy danh sách lý do admin có thể hủy đơn",
)
def get_admin_cancellation_reasons() -> ApiResponse[CancellationReasonCatalogResponse]:
    return success_response(
        data=build_cancellation_reason_catalog(list(AdminCancelReason)),
        message="Lấy danh sách lý do hủy đơn dành cho quản trị thành công",
    )

@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[AdminOrderSummaryResponse]],
    status_code=status.HTTP_200_OK,
    summary="Danh sách đơn hàng toàn hệ thống dành cho Admin (Có phân trang & Bộ lọc)",
    description=(
        "Lấy danh sách đơn hàng toàn hệ thống với phân trang, lọc theo trạng thái đơn hàng (order_status), "
        "phương thức thanh toán (payment_method), trạng thái thanh toán (payment_status), tìm kiếm theo mã đơn, "
        "tên người nhận, số điện thoại hoặc tên sản phẩm liên kết, và sắp xếp theo ngày đặt / tổng tiền."
    ),
)
def get_admin_orders(
    page: int = Query(default=1, ge=1, description="Trang hiện tại (bắt đầu từ 1)"),
    page_size: int = Query(
        default=10, ge=1, le=100, description="Số lượng mục mỗi trang (1 - 100)"
    ),
    order_status: OrderStatus | None = Query(
        default=None, description="Lọc theo trạng thái đơn hàng"
    ),
    payment_method: PaymentMethod | None = Query(
        default=None,
        description="Lọc theo phương thức thanh toán (BANK_TRANSFER, VNPAY, COD)",
    ),
    payment_status: PaymentStatus | None = Query(
        default=None,
        description="Lọc theo trạng thái thanh toán (PENDING, PAID, FAILED, REFUNDED)",
    ),
    search: str | None = Query(
        default=None,
        description="Từ khóa tìm kiếm theo mã đơn, tên khách/người nhận, SĐT hoặc tên sản phẩm",
    ),
    sort_by: str = Query(
        default="order_date_desc",
        description="Tiêu chí sắp xếp: order_date_desc, order_date_asc, total_desc, total_asc",
    ),
    service: AdminOrderService = Depends(get_admin_order_service),
) -> ApiResponse[PaginatedResponse[AdminOrderSummaryResponse]]:
    """Endpoint lấy danh sách đơn hàng cho Admin."""
    result = service.get_admin_orders(
        order_status=order_status,
        payment_method=payment_method,
        payment_status=payment_status,
        search=search,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )
    return success_response(
        data=result,
        message="Lấy danh sách đơn hàng thành công",
    )

@router.get(
    "/{order_id}",
    response_model=ApiResponse[AdminOrderDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Xem chi tiết đơn hàng dành cho Admin",
    description="Xem toàn bộ thông tin chi tiết một đơn hàng: snapshot người nhận, địa chỉ giao hàng, danh sách sản phẩm, nhật ký trạng thái order_logs, thông tin hủy đơn nếu có.",
)
def get_admin_order_detail(
    order_id: str = Path(..., description="ID của đơn hàng cần xem"),
    service: AdminOrderService = Depends(get_admin_order_service),
) -> ApiResponse[AdminOrderDetailResponse]:
    """Endpoint xem chi tiết đơn hàng cho Admin."""
    result = service.get_admin_order_detail(order_id=order_id)
    return success_response(
        data=result,
        message="Lấy chi tiết đơn hàng thành công",
    )
