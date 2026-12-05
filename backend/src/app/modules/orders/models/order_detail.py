from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.app.core.database import Base

if TYPE_CHECKING:
    from src.app.modules.orders.model import Order
    from src.app.modules.products.model import Product


class OrderDetail(Base):
    """Model đại diện cho bảng chi tiết đơn hàng (order_details)."""

    __tablename__ = "order_details"

    order_detail_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Mã định danh chi tiết đơn",
    )

    order_id: Mapped[str] = mapped_column(
        String(30),
        ForeignKey("orders.order_id", ondelete="CASCADE"),
        index=True,
        nullable=False,
        comment="Đơn hàng liên kết",
    )

    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("products.product_id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
        comment="Sản phẩm được mua",
    )

    flash_sale_item_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("flash_sale_items.flash_sale_item_id", ondelete="SET NULL"),
        index=True,
        nullable=True,
        comment="Mã item Flash Sale nếu mua theo giá Flash Sale",
    )

    is_flash_sale: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        comment="Đánh dấu dòng đơn hàng được áp dụng giá Flash Sale",
    )

    quantity: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False,
        comment="Số lượng mua",
    )

    price: Mapped[Decimal] = mapped_column(
        Numeric(38, 2),
        nullable=False,
        comment="Giá bán của sản phẩm tại thời điểm đặt hàng",
    )

    # Quan hệ ORM
    order: Mapped["Order"] = relationship("Order", back_populates="order_details")
    product: Mapped["Product"] = relationship("Product")
