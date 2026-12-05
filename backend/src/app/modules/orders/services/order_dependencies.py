from fastapi import Depends
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.services.checkout_service import CheckoutService
from src.app.modules.orders.services.order_service import OrderService


def get_order_service(db: Session = Depends(get_db)) -> OrderService:
    return OrderService(OrderRepository(db))


def get_checkout_service(db: Session = Depends(get_db)) -> CheckoutService:
    return CheckoutService(OrderRepository(db))
