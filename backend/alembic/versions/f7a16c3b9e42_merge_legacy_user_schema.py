"""merge legacy user schema with current application migrations

Revision ID: f7a16c3b9e42
Revises: d4f8a2c91e30, 91d8a4c2e6f0
Create Date: 2026-12-05

"""

from collections.abc import Sequence


revision: str = "f7a16c3b9e42"
down_revision: tuple[str, str] = ("d4f8a2c91e30", "91d8a4c2e6f0")
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
