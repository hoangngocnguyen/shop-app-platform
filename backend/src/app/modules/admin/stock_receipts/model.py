from datetime import UTC, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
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


class StockReceipt(Base):
    """Phiếu nhập kho / lô hàng nhập từ nhà cung cấp."""

    __tablename__ = "stock_receipts"

    receipt_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    receipt_code: Mapped[str] = mapped_column(
        String(50), nullable=False, unique=True, index=True
    )
    supplier_name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="DRAFT", index=True
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    total_items: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(38, 2), nullable=False, default=Decimal("0.00")
    )

    imported_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )

    items: Mapped[list["StockReceiptItem"]] = relationship(
        "StockReceiptItem",
        back_populates="receipt",
        cascade="all, delete-orphan",
        order_by="StockReceiptItem.item_id.asc()",
    )


class StockReceiptItem(Base):
    """Chi tiết từng dòng sản phẩm trong phiếu nhập kho."""

    __tablename__ = "stock_receipt_items"
    __table_args__ = (
        UniqueConstraint("receipt_id", "product_id", name="uq_stock_receipt_product"),
        CheckConstraint("quantity > 0", name="ck_stock_receipt_item_quantity_gt_0"),
        CheckConstraint(
            "import_price >= 0", name="ck_stock_receipt_item_import_price_gte_0"
        ),
    )

    item_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    receipt_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("stock_receipts.receipt_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("products.product_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    import_price: Mapped[Decimal] = mapped_column(Numeric(38, 2), nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(38, 2), nullable=False)

    receipt: Mapped["StockReceipt"] = relationship(
        "StockReceipt", back_populates="items"
    )
    product: Mapped["Product"] = relationship("Product")
