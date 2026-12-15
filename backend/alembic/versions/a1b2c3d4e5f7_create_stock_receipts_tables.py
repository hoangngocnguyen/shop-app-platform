"""create stock_receipts and stock_receipt_items tables

Revision ID: a1b2c3d4e5f7
Revises: de0787f93bf7
Create Date: 2026-12-11 08:40:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f7"
down_revision: Union[str, Sequence[str], None] = "de0787f93bf7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Tạo bảng stock_receipts và stock_receipt_items."""
    op.create_table(
        "stock_receipts",
        sa.Column("receipt_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("receipt_code", sa.String(length=50), nullable=False),
        sa.Column("supplier_name", sa.String(length=255), nullable=False),
        sa.Column(
            "status", sa.String(length=30), server_default="DRAFT", nullable=False
        ),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("total_items", sa.Integer(), server_default="0", nullable=False),
        sa.Column("total_quantity", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "total_amount",
            sa.Numeric(precision=38, scale=2),
            server_default="0.00",
            nullable=False,
        ),
        sa.Column("imported_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("receipt_id"),
    )
    op.create_index(
        op.f("ix_stock_receipts_receipt_code"),
        "stock_receipts",
        ["receipt_code"],
        unique=True,
    )
    op.create_index(
        op.f("ix_stock_receipts_status"),
        "stock_receipts",
        ["status"],
        unique=False,
    )

    op.create_table(
        "stock_receipt_items",
        sa.Column("item_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("receipt_id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("import_price", sa.Numeric(precision=38, scale=2), nullable=False),
        sa.Column("subtotal", sa.Numeric(precision=38, scale=2), nullable=False),
        sa.CheckConstraint(
            "quantity > 0", name="ck_stock_receipt_item_quantity_gt_0"
        ),
        sa.CheckConstraint(
            "import_price >= 0", name="ck_stock_receipt_item_import_price_gte_0"
        ),
        sa.ForeignKeyConstraint(
            ["product_id"], ["products.product_id"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["receipt_id"], ["stock_receipts.receipt_id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("item_id"),
        sa.UniqueConstraint("receipt_id", "product_id", name="uq_stock_receipt_product"),
    )
    op.create_index(
        op.f("ix_stock_receipt_items_product_id"),
        "stock_receipt_items",
        ["product_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_stock_receipt_items_receipt_id"),
        "stock_receipt_items",
        ["receipt_id"],
        unique=False,
    )


def downgrade() -> None:
    """Xóa bảng stock_receipt_items và stock_receipts."""
    op.drop_index(
        op.f("ix_stock_receipt_items_receipt_id"), table_name="stock_receipt_items"
    )
    op.drop_index(
        op.f("ix_stock_receipt_items_product_id"), table_name="stock_receipt_items"
    )
    op.drop_table("stock_receipt_items")

    op.drop_index(op.f("ix_stock_receipts_status"), table_name="stock_receipts")
    op.drop_index(op.f("ix_stock_receipts_receipt_code"), table_name="stock_receipts")
    op.drop_table("stock_receipts")
