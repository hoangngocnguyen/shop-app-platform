from datetime import UTC, datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.app.modules.flash_sales.pricing import FlashSaleFallbackReason


class FlashSaleSlotStatus(str, Enum):
    UPCOMING = "UPCOMING"
    ACTIVE = "ACTIVE"
    ENDED = "ENDED"


def compute_slot_status(
    start_at: datetime, end_at: datetime, now: datetime | None = None
) -> FlashSaleSlotStatus:
    cur = now or datetime.now(UTC)
    s = start_at if start_at.tzinfo else start_at.replace(tzinfo=UTC)
    e = end_at if end_at.tzinfo else end_at.replace(tzinfo=UTC)
    if cur < s:
        return FlashSaleSlotStatus.UPCOMING
    if s <= cur < e:
        return FlashSaleSlotStatus.ACTIVE
    return FlashSaleSlotStatus.ENDED


# ==============================================================================
# 1. CAMPAIGN SCHEMAS
# ==============================================================================


class FlashSaleCampaignCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    slug: str | None = Field(default=None, max_length=255)
    description: str | None = Field(default=None)
    start_at: datetime
    end_at: datetime
    is_active: bool = Field(default=True)

    @model_validator(mode="after")
    def validate_dates(self) -> "FlashSaleCampaignCreate":
        if self.end_at <= self.start_at:
            raise ValueError("Thời gian kết thúc phải lớn hơn thời gian bắt đầu")
        return self


class FlashSaleCampaignUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    slug: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None)
    start_at: datetime | None = Field(default=None)
    end_at: datetime | None = Field(default=None)
    is_active: bool | None = Field(default=None)


# ==============================================================================
# 2. SLOT SCHEMAS
# ==============================================================================


class FlashSaleSlotCreate(BaseModel):
    title: str | None = Field(default=None, max_length=100)
    start_at: datetime
    end_at: datetime
    is_active: bool = Field(default=True)

    @model_validator(mode="after")
    def validate_dates(self) -> "FlashSaleSlotCreate":
        if self.end_at <= self.start_at:
            raise ValueError("Thời gian kết thúc phải lớn hơn thời gian bắt đầu")
        return self


class FlashSaleSlotUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=100)
    start_at: datetime | None = Field(default=None)
    end_at: datetime | None = Field(default=None)
    is_active: bool | None = Field(default=None)


# ==============================================================================
# 3. ITEM SCHEMAS
# ==============================================================================


class FlashSaleItemCreate(BaseModel):
    product_id: int = Field(..., gt=0)
    flash_price: Decimal | None = Field(default=None, gt=Decimal(0))
    discount_percent: int | None = Field(default=None, ge=1, le=99)
    flash_quantity: int = Field(..., gt=0)
    limit_per_user: int = Field(default=1, ge=1)
    allow_cod: bool = Field(default=False)
    sort_order: int = Field(default=0)
    is_active: bool = Field(default=True)

    @model_validator(mode="after")
    def validate_price_or_discount(self) -> "FlashSaleItemCreate":
        if self.flash_price is None and self.discount_percent is None:
            raise ValueError("Phải cung cấp flash_price hoặc discount_percent")
        return self


class FlashSaleItemBulkCreate(BaseModel):
    items: list[FlashSaleItemCreate] = Field(..., min_length=1)


class FlashSaleCampaignCloneSlot(BaseModel):
    title: str | None = Field(default=None, max_length=100)
    start_at: datetime
    end_at: datetime
    items: list[FlashSaleItemCreate] = Field(default_factory=list)


class FlashSaleCampaignClone(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    start_at: datetime
    end_at: datetime
    slots: list[FlashSaleCampaignCloneSlot] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_dates(self) -> "FlashSaleCampaignClone":
        if self.end_at <= self.start_at:
            raise ValueError("Thời gian kết thúc phải lớn hơn thời gian bắt đầu")
        return self


class FlashSaleItemUpdate(BaseModel):
    flash_price: Decimal | None = Field(default=None, gt=Decimal(0))
    discount_percent: int | None = Field(default=None, ge=1, le=99)
    flash_quantity: int | None = Field(default=None, gt=0)
    limit_per_user: int | None = Field(default=None, ge=1)
    allow_cod: bool | None = Field(default=None)
    sort_order: int | None = Field(default=None)
    is_active: bool | None = Field(default=None)


class FlashSaleSlotItemsActiveUpdate(BaseModel):
    is_active: bool


class FlashSaleSlotItemsActiveResult(BaseModel):
    total: int
    changed: int
    already_in_target: int


# ==============================================================================
# 4. RESPONSE SCHEMAS
# ==============================================================================


class FlashSaleItemResponse(BaseModel):
    flash_sale_item_id: int
    slot_id: int
    product_id: int
    product_name: str
    product_image: str | None = None
    original_price: Decimal
    sale_price: Decimal | None = None
    flash_price: Decimal
    discount_percent: int | None = None
    flash_quantity: int
    flash_sold: int
    remaining_quantity: int
    limit_per_user: int
    allow_cod: bool
    sort_order: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class FlashSaleSlotResponse(BaseModel):
    slot_id: int
    campaign_id: int
    title: str | None = None
    start_at: datetime
    end_at: datetime
    is_active: bool
    status: FlashSaleSlotStatus
    has_orders: bool = False
    items: list[FlashSaleItemResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class FlashSaleCampaignResponse(BaseModel):
    campaign_id: int
    name: str
    slug: str
    description: str | None = None
    banner_url: str | None = None
    banner_public_id: str | None = None
    start_at: datetime
    end_at: datetime
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FlashSaleCampaignDetailResponse(FlashSaleCampaignResponse):
    has_orders: bool = False
    slots: list[FlashSaleSlotResponse] = Field(default_factory=list)


class ActiveFlashSaleResponse(BaseModel):
    server_time: datetime
    active_slots: list[FlashSaleSlotResponse] = Field(default_factory=list)
    upcoming_slots: list[FlashSaleSlotResponse] = Field(default_factory=list)


class ProductFlashSaleInfo(BaseModel):
    """Thông tin Flash Sale gắn kèm Product / Cart / Checkout."""

    flash_sale_item_id: int
    slot_id: int
    status: FlashSaleSlotStatus
    start_at: datetime
    end_at: datetime
    flash_price: Decimal
    discount_percent: int | None = None
    flash_quantity: int
    flash_sold: int
    remaining_quantity: int
    limit_per_user: int
    allow_cod: bool
    payment_timeout_minutes: int
    user_purchased_count: int = 0
    eligible: bool = True
    fallback_reason: FlashSaleFallbackReason | None = None
