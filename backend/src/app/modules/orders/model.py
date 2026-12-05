from enum import Enum


class CancelledByType(str, Enum):
    """
    Loại chủ thể thực hiện hủy đơn hàng:
    - CUSTOMER: Khách hàng chủ động hủy
    - STAFF: Nhân viên cửa hàng hủy
    - SYSTEM: Hệ thống tự động hủy (timeout, quy tắc hệ thống)
    - ADMIN: Quản trị viên hệ thống / Chăm sóc khách hàng hủy
    """

    CUSTOMER = "CUSTOMER"
    STAFF = "STAFF"
    SYSTEM = "SYSTEM"
    ADMIN = "ADMIN"

from src.app.modules.orders.models.order import Order
from src.app.modules.orders.models.order_detail import OrderDetail
from src.app.modules.orders.models.order_log import OrderLog

__all__ = ["CancelledByType", "Order", "OrderDetail", "OrderLog"]
