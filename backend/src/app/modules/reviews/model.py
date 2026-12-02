import uuid
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.app.core.database import Base
from src.app.modules.reviews.schema import ReviewStatus

if TYPE_CHECKING:
    from src.app.modules.orders.model import OrderDetail
    from src.app.modules.products.model import Product
    from src.app.modules.users.model import User


class Review(Base):
    """Model đại diện cho bảng đánh giá sản phẩm (reviews)."""

    __tablename__ = "reviews"

    review_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Mã định danh đánh giá",
    )

    order_item_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("order_details.order_detail_id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
        comment="Tham chiếu chi tiết đơn hàng (1 đánh giá / 1 OrderItem)",
    )

    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("products.product_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="Sản phẩm được đánh giá",
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="Người dùng tạo đánh giá",
    )

    rating: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        comment="Điểm đánh giá từ 1 đến 5 sao",
    )

    comment: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
        comment="Nội dung bình luận",
    )

    images: Mapped[list[str] | None] = mapped_column(
        JSON,
        nullable=True,
        default=list,
        comment="Danh sách URL hình ảnh đính kèm (tối đa 3 ảnh)",
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=ReviewStatus.VISIBLE.value,
        index=True,
        comment="Trạng thái hiển thị (VISIBLE, HIDDEN)",
    )

    edit_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        comment="Số lần đã chỉnh sửa (tối đa 1 lần)",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        comment="Thời điểm tạo đánh giá",
    )

    # Quan hệ ORM
    order_item: Mapped["OrderDetail"] = relationship("OrderDetail", lazy="select")
    product: Mapped["Product"] = relationship("Product", lazy="select")
    user: Mapped["User"] = relationship("User", lazy="select")
