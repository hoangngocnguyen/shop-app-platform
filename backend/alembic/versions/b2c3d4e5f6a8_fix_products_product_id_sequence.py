"""fix products.product_id auto increment sequence

Revision ID: b2c3d4e5f6a8
Revises: a1b2c3d4e5f7
Create Date: 2026-12-13 22:25:00.000000

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b2c3d4e5f6a8"
down_revision: Union[str, Sequence[str], None] = "a1b2c3d4e5f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Đảm bảo cột products.product_id có sequence tự tăng (SERIAL/nextval)."""
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_class c
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE c.relkind = 'S'
                  AND c.relname = 'products_product_id_seq'
                  AND n.nspname = 'public'
            ) THEN
                CREATE SEQUENCE public.products_product_id_seq;
            END IF;

            ALTER SEQUENCE public.products_product_id_seq
                OWNED BY public.products.product_id;

            PERFORM setval(
                'public.products_product_id_seq',
                COALESCE((SELECT MAX(product_id) FROM public.products), 0) + 1,
                false
            );

            ALTER TABLE public.products
                ALTER COLUMN product_id
                SET DEFAULT nextval('public.products_product_id_seq'::regclass);
        END
        $$;
        """
    )


def downgrade() -> None:
    """Gỡ default sequence khỏi products.product_id."""
    op.execute(
        """
        ALTER TABLE public.products
            ALTER COLUMN product_id DROP DEFAULT;
        """
    )
