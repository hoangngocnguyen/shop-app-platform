"""create shipper_areas table and order area index

Revision ID: c3d4e5f6a7b9
Revises: b2c3d4e5f6a8
Create Date: 2026-12-31 23:30:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "c3d4e5f6a7b9"
down_revision: Union[str, Sequence[str], None] = "b2c3d4e5f6a8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Tạo bảng shipper_areas và index phân tuyến trên bảng orders."""
    op.create_table(
        "shipper_areas",
        sa.Column(
            "id",
            sa.Integer(),
            autoincrement=True,
            nullable=False,
            comment="Mã định danh phân tuyến",
        ),
        sa.Column(
            "shipper_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
            comment="ID tài khoản shipper (users.user_id)",
        ),
        sa.Column(
            "province_code",
            sa.String(length=20),
            nullable=False,
            comment="Mã tỉnh/thành phố phụ trách",
        ),
        sa.Column(
            "ward_code",
            sa.String(length=20),
            nullable=False,
            comment="Mã phường/xã phụ trách",
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
            comment="Thời điểm gán khu vực",
        ),
        sa.ForeignKeyConstraint(
            ["province_code"],
            ["provinces.code"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["shipper_id"],
            ["users.user_id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["ward_code"],
            ["wards.code"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "shipper_id",
            "province_code",
            "ward_code",
            name="uq_shipper_areas_shipper_province_ward",
        ),
    )
    op.create_index(
        "ix_shipper_areas_shipper_id",
        "shipper_areas",
        ["shipper_id"],
        unique=False,
    )
    op.create_index(
        "ix_shipper_areas_province_ward",
        "shipper_areas",
        ["province_code", "ward_code"],
        unique=False,
    )

    # Backfill phòng ngừa nếu còn đơn cũ bị rỗng mã tỉnh/phường nhưng còn address_id gốc
    op.execute(
        """
        UPDATE orders AS o
        SET shipping_province_code = sa.province_code,
            shipping_ward_code = sa.ward_code
        FROM shipping_addresses AS sa
        WHERE o.address_id = sa.id
          AND (
              TRIM(COALESCE(o.shipping_province_code, '')) = ''
              OR TRIM(COALESCE(o.shipping_ward_code, '')) = ''
          );
        """
    )

    op.create_index(
        "ix_orders_status_shipping_area",
        "orders",
        ["status", "shipping_province_code", "shipping_ward_code"],
        unique=False,
    )


def downgrade() -> None:
    """Gỡ index phân tuyến trên orders và xóa bảng shipper_areas."""
    op.drop_index("ix_orders_status_shipping_area", table_name="orders")
    op.drop_index("ix_shipper_areas_province_ward", table_name="shipper_areas")
    op.drop_index("ix_shipper_areas_shipper_id", table_name="shipper_areas")
    op.drop_table("shipper_areas")
