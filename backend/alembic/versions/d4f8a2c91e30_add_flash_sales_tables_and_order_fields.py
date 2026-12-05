"""add flash sales tables and order fields

Revision ID: d4f8a2c91e30
Revises: ac79d764fa15
Create Date: 2026-11-29 11:08:30.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d4f8a2c91e30"
down_revision: str | Sequence[str] | None = "ac79d764fa15"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "flash_sale_campaigns",
        sa.Column("campaign_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("banner_url", sa.String(length=500), nullable=True),
        sa.Column("banner_public_id", sa.String(length=255), nullable=True),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("end_at > start_at", name="ck_fs_campaign_time_range"),
        sa.PrimaryKeyConstraint("campaign_id"),
    )
    op.create_index(
        op.f("ix_flash_sale_campaigns_slug"),
        "flash_sale_campaigns",
        ["slug"],
        unique=True,
    )

    op.create_table(
        "flash_sale_slots",
        sa.Column("slot_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("campaign_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=100), nullable=True),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("end_at > start_at", name="ck_fs_slot_time_range"),
        sa.ForeignKeyConstraint(
            ["campaign_id"],
            ["flash_sale_campaigns.campaign_id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("slot_id"),
    )
    op.create_index(
        op.f("ix_flash_sale_slots_campaign_id"),
        "flash_sale_slots",
        ["campaign_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_flash_sale_slots_start_at"),
        "flash_sale_slots",
        ["start_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_flash_sale_slots_end_at"),
        "flash_sale_slots",
        ["end_at"],
        unique=False,
    )

    op.create_table(
        "flash_sale_items",
        sa.Column("flash_sale_item_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("slot_id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=False),
        sa.Column("flash_price", sa.Numeric(precision=38, scale=2), nullable=False),
        sa.Column("discount_percent", sa.Integer(), nullable=True),
        sa.Column("flash_quantity", sa.Integer(), nullable=False),
        sa.Column("flash_sold", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("limit_per_user", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("allow_cod", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.CheckConstraint("flash_price > 0", name="ck_fs_item_price_positive"),
        sa.CheckConstraint("flash_quantity > 0", name="ck_fs_item_quantity_positive"),
        sa.CheckConstraint(
            "flash_sold >= 0 AND flash_sold <= flash_quantity",
            name="ck_fs_item_sold_range",
        ),
        sa.CheckConstraint("limit_per_user >= 1", name="ck_fs_item_limit_positive"),
        sa.ForeignKeyConstraint(
            ["product_id"],
            ["products.product_id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["slot_id"],
            ["flash_sale_slots.slot_id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("flash_sale_item_id"),
        sa.UniqueConstraint("slot_id", "product_id", name="uq_fs_slot_product"),
    )
    op.create_index(
        op.f("ix_flash_sale_items_slot_id"),
        "flash_sale_items",
        ["slot_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_flash_sale_items_product_id"),
        "flash_sale_items",
        ["product_id"],
        unique=False,
    )

    op.add_column(
        "orders",
        sa.Column(
            "payment_expires_at",
            sa.DateTime(timezone=True),
            nullable=True,
            comment="Hạn chót thanh toán online (15 phút cho đơn Flash Sale)",
        ),
    )
    op.create_index(
        op.f("ix_orders_payment_expires_at"),
        "orders",
        ["payment_expires_at"],
        unique=False,
    )

    op.add_column(
        "order_details",
        sa.Column(
            "flash_sale_item_id",
            sa.Integer(),
            nullable=True,
            comment="Mã item Flash Sale nếu mua theo giá Flash Sale",
        ),
    )
    op.add_column(
        "order_details",
        sa.Column(
            "is_flash_sale",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
            comment="Đánh dấu dòng đơn hàng được áp dụng giá Flash Sale",
        ),
    )
    op.create_index(
        op.f("ix_order_details_flash_sale_item_id"),
        "order_details",
        ["flash_sale_item_id"],
        unique=False,
    )
    op.create_foreign_key(
        "fk_order_details_flash_sale_item_id",
        "order_details",
        "flash_sale_items",
        ["flash_sale_item_id"],
        ["flash_sale_item_id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_order_details_flash_sale_item_id", "order_details", type_="foreignkey"
    )
    op.drop_index(op.f("ix_order_details_flash_sale_item_id"), table_name="order_details")
    op.drop_column("order_details", "is_flash_sale")
    op.drop_column("order_details", "flash_sale_item_id")

    op.drop_index(op.f("ix_orders_payment_expires_at"), table_name="orders")
    op.drop_column("orders", "payment_expires_at")

    op.drop_index(op.f("ix_flash_sale_items_product_id"), table_name="flash_sale_items")
    op.drop_index(op.f("ix_flash_sale_items_slot_id"), table_name="flash_sale_items")
    op.drop_table("flash_sale_items")

    op.drop_index(op.f("ix_flash_sale_slots_end_at"), table_name="flash_sale_slots")
    op.drop_index(op.f("ix_flash_sale_slots_start_at"), table_name="flash_sale_slots")
    op.drop_index(op.f("ix_flash_sale_slots_campaign_id"), table_name="flash_sale_slots")
    op.drop_table("flash_sale_slots")

    op.drop_index(op.f("ix_flash_sale_campaigns_slug"), table_name="flash_sale_campaigns")
    op.drop_table("flash_sale_campaigns")
