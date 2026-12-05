from sqlalchemy.orm import Session

from src.app.modules.orders.repositories.checkout_repository import OrderCheckoutRepositoryMixin
from src.app.modules.orders.repositories.query_repository import OrderQueryRepositoryMixin
from src.app.modules.orders.repositories.status_repository import OrderStatusRepositoryMixin


class OrderRepository(
    OrderCheckoutRepositoryMixin,
    OrderQueryRepositoryMixin,
    OrderStatusRepositoryMixin,
):
    """Repository coordinating order queries, writes, and status transitions."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def begin(self) -> None:
        if not self.db.in_transaction():
            self.db.begin()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()
