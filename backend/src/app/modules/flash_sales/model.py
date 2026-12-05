from datetime import UTC, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.app.core.database import Base

if TYPE_CHECKING:
    from src.app.modules.products.model import Product


class FlashSaleCampaign(Base):
    """Chiến dịch Flash Sale (ví dụ: Flash Sale Cuối Tuần, Lễ 30/4)."""

    __tablename__ = "flash_sale_campaigns"
    __table_args__ = (
        CheckConstraint("end_at > start_at", name="ck_fs_campaign_time_range"),
    )

    campaign_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(
        String(255), nullable=False, unique=True, index=True
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    banner_public_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )

    slots: Mapped[list["FlashSaleSlot"]] = relationship(
        "FlashSaleSlot",
        back_populates="campaign",
        cascade="all, delete-orphan",
        order_by="FlashSaleSlot.start_at",
    )


class FlashSaleSlot(Base):
    """Khung giờ trong chiến dịch Flash Sale (ví dụ: 09:00 - 12:00)."""

    __tablename__ = "flash_sale_slots"
    __table_args__ = (
        CheckConstraint("end_at > start_at", name="ck_fs_slot_time_range"),
    )

    slot_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("flash_sale_campaigns.campaign_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str | None] = mapped_column(String(100), nullable=True)
    start_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    end_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )

    campaign: Mapped["FlashSaleCampaign"] = relationship(
        "FlashSaleCampaign", back_populates="slots"
    )
    items: Mapped[list["FlashSaleItem"]] = relationship(
        "FlashSaleItem",
        back_populates="slot",
        cascade="all, delete-orphan",
        order_by="FlashSaleItem.sort_order",
    )


class FlashSaleItem(Base):
    """Sản phẩm tham gia một khung giờ Flash Sale cụ thể."""

    __tablename__ = "flash_sale_items"
    __table_args__ = (
        UniqueConstraint("slot_id", "product_id", name="uq_fs_slot_product"),
        CheckConstraint("flash_price > 0", name="ck_fs_item_price_positive"),
        CheckConstraint("flash_quantity > 0", name="ck_fs_item_quantity_positive"),
        CheckConstraint(
            "flash_sold >= 0 AND flash_sold <= flash_quantity",
            name="ck_fs_item_sold_range",
        ),
        CheckConstraint("limit_per_user >= 1", name="ck_fs_item_limit_positive"),
    )

    flash_sale_item_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    slot_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("flash_sale_slots.slot_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("products.product_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    flash_price: Mapped[Decimal] = mapped_column(Numeric(38, 2), nullable=False)
    discount_percent: Mapped[int | None] = mapped_column(Integer, nullable=True)
    flash_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    flash_sold: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    limit_per_user: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    allow_cod: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    slot: Mapped["FlashSaleSlot"] = relationship(
        "FlashSaleSlot", back_populates="items"
    )
    product: Mapped["Product"] = relationship("Product")
