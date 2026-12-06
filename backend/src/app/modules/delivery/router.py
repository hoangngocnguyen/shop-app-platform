from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.deps import require_any_role
from src.app.core.response import ApiResponse, success_response
from src.app.modules.delivery.schemas import (
    DeliveryFailReason,
    PaginatedShipperOrders,
    ShipperOrderOut,
    ShipperStatsOut,
)
from src.app.modules.delivery.service import DeliveryService
from src.app.modules.users.model import User

router = APIRouter(prefix="/orders", tags=["Shipper Delivery"])

require_shipper_or_admin = require_any_role(["SHIPPER", "ADMIN"])


@router.get(
    "/stats",
    response_model=ApiResponse[ShipperStatsOut],
    status_code=status.HTTP_200_OK,
    summary="Thống kê đơn đang giao, đã giao và tiền COD thu hộ trong ngày",
)
def get_shipper_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_shipper_or_admin),
) -> ApiResponse[ShipperStatsOut]:
    stats = DeliveryService.get_stats(db, current_user.user_id)
    return success_response(
        data=stats,
        message="Lấy thống kê giao hàng trong ngày thành công",
    )


@router.get(
    "/available",
    response_model=ApiResponse[PaginatedShipperOrders],
    status_code=status.HTTP_200_OK,
    summary="Danh sách đơn hàng chờ shipper nhận giao",
)
def list_available_orders(
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    _: User = Depends(require_shipper_or_admin),
) -> ApiResponse[PaginatedShipperOrders]:
    items, total = DeliveryService.get_available_orders(db, q, page, limit)
    return success_response(
        data=PaginatedShipperOrders(items=items, total=total, page=page, limit=limit),
        message="Lấy danh sách đơn chờ giao thành công",
    )


@router.post(
    "/{order_id}/pickup",
    response_model=ApiResponse[ShipperOrderOut],
    status_code=status.HTTP_200_OK,
    summary="Shipper nhận đơn hàng để giao",
)
def pickup_order(
    order_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_shipper_or_admin),
) -> ApiResponse[ShipperOrderOut]:
    order = DeliveryService.pickup_order(db, order_id, current_user.user_id)
    return success_response(data=order, message="Nhận đơn giao hàng thành công")


@router.get(
    "/my",
    response_model=ApiResponse[PaginatedShipperOrders],
    status_code=status.HTTP_200_OK,
    summary="Danh sách đơn hàng shipper đã nhận",
)
def list_my_orders(
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_shipper_or_admin),
) -> ApiResponse[PaginatedShipperOrders]:
    items, total = DeliveryService.get_my_orders(
        db, current_user.user_id, status_filter, page, limit, q=q
    )
    return success_response(
        data=PaginatedShipperOrders(items=items, total=total, page=page, limit=limit),
        message="Lấy danh sách đơn của shipper thành công",
    )


@router.post(
    "/{order_id}/deliver",
    response_model=ApiResponse[ShipperOrderOut],
    status_code=status.HTTP_200_OK,
    summary="Xác nhận giao hàng thành công kèm ảnh minh chứng",
)
async def deliver_order(
    order_id: str,
    proof_image: UploadFile = File(...),
    note: str | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_shipper_or_admin),
) -> ApiResponse[ShipperOrderOut]:
    order = await DeliveryService.confirm_delivery(
        db, order_id, current_user.user_id, proof_image, note=note
    )
    return success_response(data=order, message="Xác nhận giao hàng thành công")


@router.post(
    "/{order_id}/fail",
    response_model=ApiResponse[ShipperOrderOut],
    status_code=status.HTTP_200_OK,
    summary="Báo giao hàng thất bại / hẹn giao lại",
)
async def fail_delivery(
    order_id: str,
    reason_code: DeliveryFailReason = Form(...),
    note: str | None = Form(default=None),
    proof_image: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_shipper_or_admin),
) -> ApiResponse[ShipperOrderOut]:
    order = await DeliveryService.report_delivery_failure(
        db=db,
        order_id=order_id,
        shipper_id=current_user.user_id,
        reason_code=reason_code,
        note=note,
        proof_image=proof_image,
    )
    return success_response(
        data=order,
        message="Đã ghi nhận báo cáo giao hàng thất bại",
    )
