"""Convert the existing orders table to shipping snapshots.

Revision ID: 0fb7d499c830
Revises: b7c4d9e2a1f6
"""

import sqlalchemy as sa
from alembic import op

revision = "0fb7d499c830"
down_revision = "b7c4d9e2a1f6"
branch_labels = None
depends_on = None


def require_empty_orders() -> None:
    # The old free-text address cannot supply historical province/ward codes.
    # Conversely, the old schema cannot represent a complete new snapshot.
    op.execute("LOCK TABLE orders IN ACCESS EXCLUSIVE MODE")
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM orders) THEN
                RAISE EXCEPTION 'Revision 0fb7d499c830: existing orders require a reviewed shipping snapshot data migration';
            END IF;
        END $$;
        """
    )


def upgrade() -> None:
    require_empty_orders()
    op.alter_column("orders", "receiver_name", new_column_name="shipping_recipient_name")
    op.alter_column("orders", "shipping_address", new_column_name="shipping_address_line")
    op.alter_column("orders", "delivery_date", new_column_name="estimated_delivery_date")
    for column in ("order_date", "payment_date", "estimated_delivery_date", "updated_at"):
        op.alter_column("orders", column, type_=sa.DateTime(timezone=True))
    op.alter_column("orders", "total", type_=sa.Numeric(12, 2))
    op.alter_column("orders", "shipping_phone", type_=sa.String(20))
    op.alter_column("orders", "payment_method", type_=sa.String(30), nullable=False)
    op.add_column("orders", sa.Column("address_id", sa.Integer()))
    op.create_foreign_key(
        "orders_address_id_fkey", "orders", "shipping_addresses",
        ["address_id"], ["id"], ondelete="SET NULL",
    )
    op.add_column("orders", sa.Column("delivered_at", sa.DateTime(timezone=True)))
    for unit in ("province", "ward"):
        op.add_column("orders", sa.Column(f"shipping_{unit}_code", sa.String(20), nullable=False))
        op.add_column("orders", sa.Column(f"shipping_{unit}_name", sa.String(255), nullable=False))


def downgrade() -> None:
    require_empty_orders()
    for unit in ("ward", "province"):
        op.drop_column("orders", f"shipping_{unit}_name")
        op.drop_column("orders", f"shipping_{unit}_code")
    op.drop_column("orders", "delivered_at")
    op.drop_column("orders", "address_id")
    op.alter_column("orders", "payment_method", type_=sa.String(255), nullable=True)
    op.alter_column("orders", "shipping_phone", type_=sa.String(255))
    op.alter_column("orders", "total", type_=sa.Numeric(38, 2))
    for column in ("order_date", "payment_date", "estimated_delivery_date", "updated_at"):
        op.alter_column("orders", column, type_=sa.DateTime())
    op.alter_column("orders", "estimated_delivery_date", new_column_name="delivery_date")
    op.alter_column("orders", "shipping_address_line", new_column_name="shipping_address")
    op.alter_column("orders", "shipping_recipient_name", new_column_name="receiver_name")
