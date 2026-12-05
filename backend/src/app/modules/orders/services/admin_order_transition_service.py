from __future__ import annotations

from datetime import (
    UTC,
    datetime,
)
from uuid import UUID
from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.schemas.order_responses import (
    BulkOrderActionResponse,
    BulkOrderActionResultItem,
)

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class AdminOrderTransitionMixin:
    repository: OrderRepository

    def confirm_orders(
        self,
        admin_id: UUID,
        order_ids: list[str],
        note: str | None = None,
    ) -> BulkOrderActionResponse:
        """
        Admin xác nhận đơn hàng (PENDING -> PROCESSING).
        Hỗ trợ danh sách 1 hoặc nhiều đơn hàng.
        - Nếu thanh toán là BANK_TRANSFER (QR), tự động xác nhận đã thanh toán (payment_status = PAID).
        - Ghi log vào order_logs.
        """
        results: list[BulkOrderActionResultItem] = []
        success_count = 0

        # Loại bỏ trùng lặp order_ids
        unique_order_ids = list(dict.fromkeys(order_ids))
        orders = self.repository.get_orders_by_ids(unique_order_ids, for_update=True)
        order_map = {o.order_id: o for o in orders}

        now_time = datetime.now(UTC)

        for oid in unique_order_ids:
            order = order_map.get(oid)
            if not order:
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        message="Đơn hàng không tồn tại trong hệ thống.",
                    )
                )
                continue

            if order.status != OrderStatus.PENDING.value:
                prev_status = order.status
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        previous_status=prev_status,
                        current_status=prev_status,
                        message=f"Không thể xác nhận đơn hàng đang ở trạng thái '{prev_status}'. Chỉ xác nhận đơn 'PENDING'.",
                    )
                )
                continue

            if (
                order.payment_method == PaymentMethod.VNPAY.value
                and order.payment_status != PaymentStatus.PAID.value
            ):
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        previous_status=order.status,
                        current_status=order.status,
                        message="Chỉ xác nhận đơn VNPAY sau khi thanh toán thành công.",
                    )
                )
                continue

            # Chuyển trạng thái
            order.status = OrderStatus.PROCESSING.value
            order.updated_at = now_time

            # Nếu thanh toán là chuyển khoản QR (BANK_TRANSFER), đồng thời cập nhật thanh toán thành công
            if order.payment_method == PaymentMethod.BANK_TRANSFER.value and order.payment_status != PaymentStatus.PAID.value:
                order.payment_status = PaymentStatus.PAID.value
                order.payment_date = now_time

            log_desc = note.strip() if note and note.strip() else "Shop đã xác nhận đơn hàng và đang chuẩn bị hàng để giao đến bạn"
            self.repository.add_order_log(
                order_id=order.order_id,
                status=OrderStatus.PROCESSING.value,
                description=log_desc,
                user_id=admin_id,
            )

            success_count += 1
            results.append(
                BulkOrderActionResultItem(
                    order_id=oid,
                    success=True,
                    previous_status=OrderStatus.PENDING.value,
                    current_status=OrderStatus.PROCESSING.value,
                    message="Xác nhận đơn hàng thành công.",
                )
            )

        if success_count > 0:
            self.repository.commit()

        return BulkOrderActionResponse(
            total_requested=len(unique_order_ids),
            success_count=success_count,
            failure_count=len(unique_order_ids) - success_count,
            results=results,
        )

    def start_shipping_orders(
        self,
        admin_id: UUID,
        order_ids: list[str],
        note: str | None = None,
    ) -> BulkOrderActionResponse:
        """
        Admin chuyển trạng thái sang giao hàng (PROCESSING -> SHIPPING).
        Hỗ trợ danh sách 1 hoặc nhiều đơn hàng.
        - Ghi log vào order_logs.
        """
        results: list[BulkOrderActionResultItem] = []
        success_count = 0

        unique_order_ids = list(dict.fromkeys(order_ids))
        orders = self.repository.get_orders_by_ids(unique_order_ids, for_update=True)
        order_map = {o.order_id: o for o in orders}

        now_time = datetime.now(UTC)

        for oid in unique_order_ids:
            order = order_map.get(oid)
            if not order:
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        message="Đơn hàng không tồn tại trong hệ thống.",
                    )
                )
                continue

            if order.status != OrderStatus.PROCESSING.value:
                prev_status = order.status
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        previous_status=prev_status,
                        current_status=prev_status,
                        message=f"Không thể chuyển sang giao hàng cho đơn đang ở trạng thái '{prev_status}'. Chỉ áp dụng cho đơn 'PROCESSING'.",
                    )
                )
                continue

            order.status = OrderStatus.SHIPPING.value
            order.updated_at = now_time

            log_desc = note.strip() if note and note.strip() else "Đơn hàng bắt đầu vận chuyển"
            self.repository.add_order_log(
                order_id=order.order_id,
                status=OrderStatus.SHIPPING.value,
                description=log_desc,
                user_id=admin_id,
            )

            success_count += 1
            results.append(
                BulkOrderActionResultItem(
                    order_id=oid,
                    success=True,
                    previous_status=OrderStatus.PROCESSING.value,
                    current_status=OrderStatus.SHIPPING.value,
                    message="Chuyển đơn hàng sang trạng thái vận chuyển thành công.",
                )
            )

        if success_count > 0:
            self.repository.commit()

        return BulkOrderActionResponse(
            total_requested=len(unique_order_ids),
            success_count=success_count,
            failure_count=len(unique_order_ids) - success_count,
            results=results,
        )
