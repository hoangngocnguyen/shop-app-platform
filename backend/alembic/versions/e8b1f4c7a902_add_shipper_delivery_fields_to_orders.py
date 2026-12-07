"""add shipper delivery fields to orders

Revision ID: e8b1f4c7a902
Revises: d4f8a2c91e30
Create Date: 2026-12-05 22:15:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e8b1f4c7a902"
down_revision: str | Sequence[str] | None = "d4f8a2c91e30"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add shipper assignment, pickup timestamp, and delivery proof URL to orders."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {col["name"] for col in inspector.get_columns("orders")}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes("orders")}
    existing_fks = {fk["name"] for fk in inspector.get_foreign_keys("orders")}

    if "shipper_id" not in existing_columns:
        op.add_column(
            "orders",
            sa.Column(
                "shipper_id",
                sa.UUID(),
                nullable=True,
                comment="ID tài khoản shipper nhận giao đơn hàng",
            ),
        )
    if "shipping_at" not in existing_columns:
        op.add_column(
            "orders",
            sa.Column(
                "shipping_at",
                sa.DateTime(timezone=True),
                nullable=True,
                comment="Thời điểm shipper nhận đơn và bắt đầu giao hàng",
            ),
        )
    if "delivery_proof_url" not in existing_columns:
        op.add_column(
            "orders",
            sa.Column(
                "delivery_proof_url",
                sa.String(length=500),
                nullable=True,
                comment="URL ảnh minh chứng giao hàng thành công",
            ),
        )

    shipper_idx = op.f("ix_orders_shipper_id")
    if shipper_idx not in existing_indexes:
        op.create_index(shipper_idx, "orders", ["shipper_id"], unique=False)

    if "fk_orders_shipper_id_users" not in existing_fks:
        op.create_foreign_key(
            "fk_orders_shipper_id_users",
            "orders",
            "users",
            ["shipper_id"],
            ["user_id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    """Remove shipper delivery columns from orders."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {col["name"] for col in inspector.get_columns("orders")}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes("orders")}
    existing_fks = {fk["name"] for fk in inspector.get_foreign_keys("orders")}

    if "fk_orders_shipper_id_users" in existing_fks:
        op.drop_constraint("fk_orders_shipper_id_users", "orders", type_="foreignkey")
    shipper_idx = op.f("ix_orders_shipper_id")
    if shipper_idx in existing_indexes:
        op.drop_index(shipper_idx, table_name="orders")
    if "delivery_proof_url" in existing_columns:
        op.drop_column("orders", "delivery_proof_url")
    if "shipping_at" in existing_columns:
        op.drop_column("orders", "shipping_at")
    if "shipper_id" in existing_columns:
        op.drop_column("orders", "shipper_id")
