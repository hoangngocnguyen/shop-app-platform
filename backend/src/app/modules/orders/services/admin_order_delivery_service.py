from __future__ import annotations

from datetime import (
    UTC,
    datetime,
)
from uuid import UUID
from src.app.core.exceptions import (
    AppException,
    NotFoundException,
)
from src.app.modules.orders.enums.order_enums import (
    CANCEL_REASON_TEXT,
    AdminCancelReason,
    CancelledByType,
    OrderStatus,
    PaymentStatus,
)
from src.app.modules.orders.schemas.order_requests import AdminCancelOrderRequest
from src.app.modules.orders.schemas.order_responses import (
    BulkOrderActionResponse,
    BulkOrderActionResultItem,
    OrderActionResponse,
)

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class AdminOrderDeliveryMixin:
    repository: OrderRepository

    def complete_delivery_orders(
        self,
        admin_id: UUID,
        order_ids: list[str],
        note: str | None = None,
    ) -> BulkOrderActionResponse:
        """
        Admin xác nhận đơn hàng đã giao thành công (SHIPPING -> DELIVERED).
        Hỗ trợ danh sách 1 hoặc nhiều đơn hàng.
        - Tự động set delivered_at = now().
        - Nếu đơn là COD hoặc chưa thanh toán, tự động set payment_status = PAID.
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

            if order.status != OrderStatus.SHIPPING.value:
                prev_status = order.status
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        previous_status=prev_status,
                        current_status=prev_status,
                        message=f"Không thể xác nhận giao thành công cho đơn đang ở trạng thái '{prev_status}'. Chỉ áp dụng cho đơn 'SHIPPING'.",
                    )
                )
                continue

            order.status = OrderStatus.DELIVERED.value
            order.delivered_at = now_time
            order.updated_at = now_time

            # Đơn hàng COD hoặc chưa thanh toán được thanh toán khi nhận hàng
            if order.payment_status != PaymentStatus.PAID.value:
                order.payment_status = PaymentStatus.PAID.value
                order.payment_date = now_time

            log_desc = note.strip() if note and note.strip() else "Giao hàng thành công"
            self.repository.add_order_log(
                order_id=order.order_id,
                status=OrderStatus.DELIVERED.value,
                description=log_desc,
                user_id=admin_id,
            )

            success_count += 1
            results.append(
                BulkOrderActionResultItem(
                    order_id=oid,
                    success=True,
                    previous_status=OrderStatus.SHIPPING.value,
                    current_status=OrderStatus.DELIVERED.value,
                    message="Xác nhận giao hàng thành công.",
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

    def admin_cancel_order(
        self,
        admin_id: UUID,
        order_id: str,
        request: AdminCancelOrderRequest,
        role_type: CancelledByType = CancelledByType.ADMIN,
    ) -> OrderActionResponse:
        """Admin / ShopOwner hủy đơn hàng với lý do chuẩn hóa theo catalog."""
        order = self.repository.get_admin_order_by_id(order_id=order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        if order.status in {OrderStatus.COMPLETED.value, OrderStatus.CANCELLED.value}:
            raise AppException(
                status_code=409,
                message=f"Đơn hàng đang ở trạng thái '{order.status}', không thể thực hiện hủy.",
                error_code="INVALID_ORDER_STATE",
            )

        reason_code_str = request.reason_code.value
        reason_label = CANCEL_REASON_TEXT.get(reason_code_str, reason_code_str)

        custom_reason = (
            request.custom_reason.strip() if request.custom_reason is not None else ""
        )

        if request.reason_code == AdminCancelReason.OTHER:
            if not custom_reason:
                raise AppException(
                    status_code=400,
                    message="Vui lòng nhập ghi chú chi tiết khi chọn lý do OTHER.",
                    error_code="INVALID_REASON",
                )
            display_reason = f"Lý do khác: {custom_reason}"
            log_reason = f"[{reason_code_str}] Lý do khác: {custom_reason}"
        elif custom_reason:
            display_reason = f"{reason_label} (Ghi chú: {custom_reason})"
            log_reason = f"[{reason_code_str}] {reason_label} (Ghi chú: {custom_reason})"
        else:
            display_reason = reason_label
            log_reason = f"[{reason_code_str}] {reason_label}"

        self.repository.restore_inventory(order=order)

        cancelled_now = datetime.now(UTC)
        actor_name = (
            "Quản trị viên" if role_type == CancelledByType.ADMIN else "Chủ cửa hàng"
        )
        log_desc = (
            f"{actor_name} (ID: {admin_id}) hủy đơn hàng. Lý do: {log_reason}."
        )

        updated_order = self.repository.cancel_order_record(
            order=order,
            cancel_reason=display_reason,
            cancelled_by_type=role_type.value,
            cancelled_by_id=admin_id,
            cancelled_at=cancelled_now,
            log_description=log_desc,
        )

        return OrderActionResponse(
            order_id=updated_order.order_id,
            status=OrderStatus.CANCELLED,
            message=f"{actor_name} đã hủy đơn hàng thành công.",
            cancel_reason=updated_order.cancel_reason,
            cancelled_by_type=updated_order.cancelled_by_type,
            cancelled_at=updated_order.cancelled_at,
        )
