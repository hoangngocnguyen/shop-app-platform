from fastapi import APIRouter, Depends

from src.app.core.deps import require_any_role


def create_admin_order_router() -> APIRouter:
    return APIRouter(
        prefix="/admin/orders",
        tags=["Admin Orders - Quản trị Đơn hàng"],
        dependencies=[Depends(require_any_role(["ADMIN", "STAFF"]))],
    )
