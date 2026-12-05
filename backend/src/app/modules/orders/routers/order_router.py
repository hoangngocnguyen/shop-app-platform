from fastapi import APIRouter

from src.app.modules.orders.routers.order_action_router import router as action_router
from src.app.modules.orders.routers.order_create_router import router as create_router
from src.app.modules.orders.routers.order_query_router import router as query_router
from src.app.modules.orders.routers.order_reorder_router import router as reorder_router
from src.app.modules.orders.services.order_dependencies import get_checkout_service, get_order_service

router = APIRouter()
for route_group in (query_router, create_router, action_router, reorder_router):
    router.routes.extend(route_group.routes)

__all__ = ["get_checkout_service", "get_order_service", "router"]
