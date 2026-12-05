from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ShipperOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    order_code: str
    status: str
    recipient_name: str
    recipient_phone: str
    shipping_address: str
    total_amount: Decimal
    payment_method: str
    payment_status: str | None = None
    shipper_id: UUID | None = None
    shipping_at: datetime | None = None
    delivered_at: datetime | None = None
    delivery_proof_url: str | None = None
    created_at: datetime


class PaginatedShipperOrders(BaseModel):
    items: list[ShipperOrderOut]
    total: int
    page: int
    limit: int
