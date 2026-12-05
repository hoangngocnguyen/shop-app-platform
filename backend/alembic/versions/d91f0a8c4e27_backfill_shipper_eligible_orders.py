"""Move existing eligible orders into the shipper queue.

Revision ID: d91f0a8c4e27
Revises: b843a1d6c92f
"""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "d91f0a8c4e27"
down_revision: str | Sequence[str] | None = "b843a1d6c92f"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SOURCE = "shipper_eligible_orders_backfill"


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            WITH transitioned AS (
                UPDATE orders
                SET status = 'PROCESSING', updated_at = CURRENT_TIMESTAMP
                WHERE status = 'PENDING'
                  AND shipper_id IS NULL
                  AND (
                    payment_method = 'COD'
                    OR (
                      payment_method IN ('VNPAY', 'BANK_TRANSFER')
                      AND payment_status = 'PAID'
                    )
                  )
                RETURNING order_id
            )
            INSERT INTO order_logs (
                order_id, status, description, extra_data, user_id, log_date, updated_at
            )
            SELECT
                order_id,
                'PROCESSING',
                'Đơn được đưa vào hàng chờ shipper theo luồng tự động',
                '{"source":"shipper_eligible_orders_backfill","from_status":"PENDING","to_status":"PROCESSING"}'::json,
                NULL,
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP
            FROM transitioned
            """
        )
    )


def downgrade() -> None:
    op.execute(
        sa.text(
            """
            UPDATE orders
            SET status = 'PENDING', updated_at = CURRENT_TIMESTAMP
            WHERE status = 'PROCESSING'
              AND shipper_id IS NULL
              AND order_id IN (
                SELECT order_id
                FROM order_logs
                WHERE extra_data ->> 'source' = :source
              )
            """
        ).bindparams(source=SOURCE)
    )
    op.execute(
        sa.text(
            """
            DELETE FROM order_logs
            WHERE extra_data ->> 'source' = :source
              AND order_id IN (
                SELECT order_id FROM orders
                WHERE status = 'PENDING' AND shipper_id IS NULL
              )
            """
        ).bindparams(source=SOURCE)
    )
