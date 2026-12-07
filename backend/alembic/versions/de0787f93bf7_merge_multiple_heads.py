"""merge multiple heads

Revision ID: de0787f93bf7
Revises: f1a2b3c4d5e6, f4a9c2d81e15
Create Date: 2026-12-07 08:45:12.265197

"""

from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = "de0787f93bf7"
down_revision: str | Sequence[str] | None = ("f1a2b3c4d5e6", "f4a9c2d81e15")
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""


def downgrade() -> None:
    """Downgrade schema."""
