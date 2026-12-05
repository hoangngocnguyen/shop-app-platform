from typing import Literal
from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.deps import require_shipper
from src.app.core.pagination import PaginatedResponse
from src.app.core.response import ApiResponse, success_response
from src.app.modules.delivery.schemas import ShipperOrderResponse
from src.app.modules.delivery.service import (
    deliver_order,
    get_available_orders,
    get_my_orders,
    pickup_order,
)
from src.app.modules.users.model import User

router = APIRouter(
    prefix="/shipper/orders",
    tags=["Shipper Orders"],
    dependencies=[Depends(require_shipper)],
)


@router.get(
    "/available",
    response_model=ApiResponse[PaginatedResponse[ShipperOrderResponse]],
)
def list_available_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    search: str | None = Query(None, max_length=100),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[ShipperOrderResponse]]:
    result = get_available_orders(db, page, page_size, search)
    return success_response(data=result, message="Lấy danh sách đơn chờ giao thành công")


@router.get(
    "/my",
    response_model=ApiResponse[PaginatedResponse[ShipperOrderResponse]],
)
def list_my_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    status_filter: Literal["SHIPPING", "DELIVERED"] = Query("SHIPPING", alias="status"),
    search: str | None = Query(None, max_length=100),
    current_user: User = Depends(require_shipper),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[ShipperOrderResponse]]:
    result = get_my_orders(
        db,
        current_user.user_id,
        status_filter,
        page,
        page_size,
        search,
    )
    return success_response(data=result, message="Lấy danh sách đơn hàng của tôi thành công")


@router.post(
    "/{order_id}/pickup",
    response_model=ApiResponse[ShipperOrderResponse],
    status_code=status.HTTP_200_OK,
)
def pickup(
    order_id: str = Path(..., min_length=1, max_length=30),
    current_user: User = Depends(require_shipper),
    db: Session = Depends(get_db),
) -> ApiResponse[ShipperOrderResponse]:
    result = pickup_order(db, order_id, current_user.user_id)
    return success_response(data=result, message="Nhận đơn đi giao thành công")


@router.post(
    "/{order_id}/deliver",
    response_model=ApiResponse[ShipperOrderResponse],
)
def deliver(
    order_id: str = Path(..., min_length=1, max_length=30),
    current_user: User = Depends(require_shipper),
    db: Session = Depends(get_db),
) -> ApiResponse[ShipperOrderResponse]:
    result = deliver_order(db, order_id, current_user.user_id)
    return success_response(data=result, message="Xác nhận giao hàng thành công")
