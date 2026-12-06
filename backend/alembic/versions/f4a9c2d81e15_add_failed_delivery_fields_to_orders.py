"""add failed delivery tracking fields to orders

Revision ID: f4a9c2d81e15
Revises: e8b1f4c7a902
Create Date: 2026-12-06 17:15:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f4a9c2d81e15"
down_revision: str | Sequence[str] | None = "e8b1f4c7a902"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add failed_delivery_count and delivery_note columns to orders."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {col["name"] for col in inspector.get_columns("orders")}

    if "failed_delivery_count" not in existing_columns:
        op.add_column(
            "orders",
            sa.Column(
                "failed_delivery_count",
                sa.Integer(),
                nullable=False,
                server_default="0",
                comment="Số lần shipper giao hàng thất bại",
            ),
        )
    if "delivery_note" not in existing_columns:
        op.add_column(
            "orders",
            sa.Column(
                "delivery_note",
                sa.String(length=500),
                nullable=True,
                comment="Ghi chú giao hàng hoặc lý do giao thất bại gần nhất từ shipper",
            ),
        )


def downgrade() -> None:
    """Remove failed_delivery_count and delivery_note columns from orders."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {col["name"] for col in inspector.get_columns("orders")}

    if "delivery_note" in existing_columns:
        op.drop_column("orders", "delivery_note")
    if "failed_delivery_count" in existing_columns:
        op.drop_column("orders", "failed_delivery_count")
