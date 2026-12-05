from uuid import UUID
from fastapi import (
    Depends,
    Path,
    status,
)
from src.app.core.deps import get_current_user_id
from src.app.core.response import (
    ApiResponse,
    success_response,
)
from src.app.modules.orders.schemas.checkout_schema import CheckoutPreviewResponse
from src.app.modules.orders.services.checkout_service import CheckoutService
from src.app.modules.orders.services.order_dependencies import get_checkout_service


from src.app.modules.orders.routers.order_base import create_order_router

router = create_order_router()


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
