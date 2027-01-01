from datetime import datetime
from decimal import Decimal
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DeliveryFailReason(str, Enum):
    """Các lý do giao hàng thất bại chuẩn hóa theo quy trình SPX / LEX."""

    CUSTOMER_UNREACHABLE = "CUSTOMER_UNREACHABLE"
    RESCHEDULE_REQUESTED = "RESCHEDULE_REQUESTED"
    INVALID_ADDRESS_OR_PHONE = "INVALID_ADDRESS_OR_PHONE"
    CUSTOMER_REFUSED = "CUSTOMER_REFUSED"


DELIVERY_FAIL_REASON_LABELS: dict[str, str] = {
    DeliveryFailReason.CUSTOMER_UNREACHABLE.value: "Khách không nghe máy / Thuê bao",
    DeliveryFailReason.RESCHEDULE_REQUESTED.value: "Khách hẹn giao lại vào thời gian khác",
    DeliveryFailReason.INVALID_ADDRESS_OR_PHONE.value: "Sai địa chỉ hoặc sai số điện thoại",
    DeliveryFailReason.CUSTOMER_REFUSED.value: "Khách từ chối nhận hàng",
}

MAX_FAILED_DELIVERY_ATTEMPTS = 3


class ShipperOrderItemOut(BaseModel):
    """Thông tin sản phẩm trong kiện hàng hiển thị cho Shipper kiểm đếm."""

    model_config = ConfigDict(from_attributes=True)

    product_id: int
    product_name: str
    product_image: str | None = None
    quantity: int
    price: Decimal


class ShipperAreaOut(BaseModel):
    """Khu vực (tỉnh/phường) được phân công cho shipper."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    shipper_id: UUID
    province_code: str
    province_name: str | None = None
    ward_code: str
    ward_name: str | None = None
    created_at: datetime


class ShipperOrderOut(BaseModel):
    """DTO đơn hàng dành cho giao diện Shipper."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    order_code: str
    status: str
    recipient_name: str
    recipient_phone: str
    shipping_address: str
    shipping_province_code: str | None = None
    shipping_province_name: str | None = None
    shipping_ward_code: str | None = None
    shipping_ward_name: str | None = None
    total_amount: Decimal
    payment_method: str
    payment_status: str | None = None
    shipper_id: UUID | None = None
    shipping_at: datetime | None = None
    delivered_at: datetime | None = None
    delivery_proof_url: str | None = None
    failed_delivery_count: int = 0
    delivery_note: str | None = None
    customer_note: str | None = None
    items: list[ShipperOrderItemOut] = Field(default_factory=list)
    total_items: int = 0
    created_at: datetime


class PaginatedShipperOrders(BaseModel):
    items: list[ShipperOrderOut]
    total: int
    page: int
    limit: int
    has_assigned_areas: bool = True


class ShipperStatsOut(BaseModel):
    """Thống kê vận hành & đối soát COD trong ngày cho Shipper."""

    shipping_count: int = 0
    delivered_today_count: int = 0
    cod_collected_today: Decimal = Decimal("0.00")
