from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)


class ShipperOrderResponse(BaseModel):
    order_id: str
    status: OrderStatus
    shipping_recipient_name: str
    shipping_phone: str
    shipping_address: str
    total_amount: Decimal = Field(ge=0)
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    amount_to_collect: Decimal = Field(ge=0)
    created_at: datetime
    shipping_at: datetime | None = None
    delivered_at: datetime | None = None


