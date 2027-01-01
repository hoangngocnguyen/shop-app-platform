import uuid
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.app.core.database import Base

if TYPE_CHECKING:
    from src.app.modules.locations.model import Province, Ward
    from src.app.modules.users.model import User


class Shipper(Base):
    """Model đại diện cho bảng đơn vị / nhân viên vận chuyển (shipper)."""

    __tablename__ = "shipper"

    shipper_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True, comment="Mã định danh shipper"
    )

    name: Mapped[str] = mapped_column(
        String(50), nullable=False, comment="Tên shipper / Đơn vị vận chuyển"
    )

    phone: Mapped[str] = mapped_column(
        String(10), nullable=False, comment="Số điện thoại liên hệ"
    )

    status: Mapped[str | None] = mapped_column(
        String(50),
        default="ACTIVE",
        nullable=True,
        comment="Trạng thái hoạt động (ACTIVE, INACTIVE)",
    )


class ShipperArea(Base):
    """Bảng phân tuyến nhiều–nhiều giữa tài khoản shipper và khu vực (tỉnh/phường)."""

    __tablename__ = "shipper_areas"
    __table_args__ = (
        UniqueConstraint(
            "shipper_id",
            "province_code",
            "ward_code",
            name="uq_shipper_areas_shipper_province_ward",
        ),
        Index(
            "ix_shipper_areas_province_ward",
            "province_code",
            "ward_code",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True, comment="Mã định danh phân tuyến"
    )

    shipper_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="ID tài khoản shipper (users.user_id)",
    )

    province_code: Mapped[str] = mapped_column(
        String(20),
        ForeignKey("provinces.code", ondelete="CASCADE"),
        nullable=False,
        comment="Mã tỉnh/thành phố phụ trách",
    )

    ward_code: Mapped[str] = mapped_column(
        String(20),
        ForeignKey("wards.code", ondelete="CASCADE"),
        nullable=False,
        comment="Mã phường/xã phụ trách",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        comment="Thời điểm gán khu vực",
    )

    shipper: Mapped["User"] = relationship("User", foreign_keys=[shipper_id])
    province: Mapped["Province"] = relationship("Province", foreign_keys=[province_code])
    ward: Mapped["Ward"] = relationship("Ward", foreign_keys=[ward_code])


class ShipperAreaChangeRequest(Base):
    """Đề xuất thay đổi khu vực giao hàng, chờ admin duyệt."""

    __tablename__ = "shipper_area_change_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    shipper_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    province_code: Mapped[str] = mapped_column(
        String(20),
        ForeignKey("provinces.code", ondelete="CASCADE"),
        nullable=False,
    )
    ward_code: Mapped[str] = mapped_column(
        String(20),
        ForeignKey("wards.code", ondelete="CASCADE"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(20),
        default="PENDING",
        nullable=False,
        index=True,
    )
    requested_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )

    province: Mapped["Province"] = relationship("Province", foreign_keys=[province_code])
    ward: Mapped["Ward"] = relationship("Ward", foreign_keys=[ward_code])
