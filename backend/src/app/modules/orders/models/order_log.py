import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.app.core.database import Base

if TYPE_CHECKING:
    from src.app.modules.orders.model import Order
    from src.app.modules.users.model import User


class OrderLog(Base):
    """Model đại diện cho bảng nhật ký đơn hàng (order_logs)."""

    __tablename__ = "order_logs"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Mã định danh bản ghi log",
    )

    order_id: Mapped[str] = mapped_column(
        String(30),
        ForeignKey("orders.order_id", ondelete="CASCADE"),
        index=True,
        nullable=False,
        comment="Đơn hàng được theo dõi",
    )

    status: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
        comment="Trạng thái đơn tại thời điểm ghi log",
    )

    description: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
        comment="Mô tả chi tiết hành động / diễn biến",
    )

    extra_data: Mapped[dict[str, Any] | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
        comment="Metadata kỹ thuật chi tiết của sự kiện (dạng JSON)",
    )

    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
        comment="Người thực hiện thao tác",
    )

    log_date: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
        comment="Thời điểm ghi nhận sự kiện",
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
        comment="Thời điểm cập nhật log",
    )

    # Quan hệ ORM
    order: Mapped["Order"] = relationship("Order", back_populates="order_logs")
    user: Mapped["User | None"] = relationship("User")
