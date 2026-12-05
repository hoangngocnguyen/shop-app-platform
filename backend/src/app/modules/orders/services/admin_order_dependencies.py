from fastapi import Depends
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.services.admin_order_service import AdminOrderService


def get_admin_order_service(
    db: Session = Depends(get_db),
) -> AdminOrderService:
    return AdminOrderService(OrderRepository(db))
