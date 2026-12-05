from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.services.admin_order_delivery_service import AdminOrderDeliveryMixin
from src.app.modules.orders.services.admin_order_query_service import AdminOrderQueryMixin
from src.app.modules.orders.services.admin_order_transition_service import AdminOrderTransitionMixin


class AdminOrderService(
    AdminOrderQueryMixin,
    AdminOrderTransitionMixin,
    AdminOrderDeliveryMixin,
):
    """Public service coordinating admin order workflows."""

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository
