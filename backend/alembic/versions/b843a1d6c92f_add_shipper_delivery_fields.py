"""Add shipper assignment and delivery timestamps.

Revision ID: b843a1d6c92f
Revises: f7a16c3b9e42
Create Date: 2026-12-05
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "b843a1d6c92f"
down_revision: str | Sequence[str] | None = "f7a16c3b9e42"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "orders",
        sa.Column("shipper_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.add_column(
        "orders",
        sa.Column("shipping_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_orders_shipper_id_users",
        "orders",
        "users",
        ["shipper_id"],
        ["user_id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_orders_shipper_id", "orders", ["shipper_id"])

    op.execute(
        sa.text(
            "INSERT INTO roles (code, name) "
            "SELECT 'SHIPPER', 'Nhân viên giao hàng' "
            "WHERE NOT EXISTS (SELECT 1 FROM roles WHERE code = 'SHIPPER')"
        )
    )


def downgrade() -> None:
    op.drop_index("ix_orders_shipper_id", table_name="orders")
    op.drop_constraint("fk_orders_shipper_id_users", "orders", type_="foreignkey")
    op.drop_column("orders", "shipping_at")
    op.drop_column("orders", "shipper_id")

    op.execute(
        sa.text(
            "DELETE FROM roles WHERE code = 'SHIPPER' "
            "AND NOT EXISTS (SELECT 1 FROM users WHERE users.role_id = roles.id)"
        )
    )
