"""create shipper area change requests

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b9
Create Date: 2027-01-01
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "d4e5f6a7b8c9"
down_revision: Union[str, Sequence[str], None] = "c3d4e5f6a7b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "shipper_area_change_requests",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("shipper_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("province_code", sa.String(length=20), nullable=False),
        sa.Column("ward_code", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="PENDING"),
        sa.Column("requested_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True)),
        sa.ForeignKeyConstraint(["shipper_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["province_code"], ["provinces.code"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["ward_code"], ["wards.code"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reviewed_by"], ["users.user_id"], ondelete="SET NULL"),
    )
    op.create_index(
        "ix_shipper_area_change_requests_shipper_id",
        "shipper_area_change_requests",
        ["shipper_id"],
    )
    op.create_index(
        "ix_shipper_area_change_requests_status",
        "shipper_area_change_requests",
        ["status"],
    )


def downgrade() -> None:
    op.drop_index("ix_shipper_area_change_requests_status", table_name="shipper_area_change_requests")
    op.drop_index("ix_shipper_area_change_requests_shipper_id", table_name="shipper_area_change_requests")
    op.drop_table("shipper_area_change_requests")
