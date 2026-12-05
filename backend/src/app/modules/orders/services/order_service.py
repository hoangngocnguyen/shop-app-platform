from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.services.order_action_service import OrderActionMixin
from src.app.modules.orders.services.order_creation_service import OrderCreationMixin
from src.app.modules.orders.services.order_query_service import OrderQueryMixin


class OrderService(OrderCreationMixin, OrderQueryMixin, OrderActionMixin):
    """Public service coordinating order creation, queries, and actions."""

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository
        self.order_repository = repository
