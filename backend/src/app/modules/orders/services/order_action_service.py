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
    CancelledByType,
    CustomerCancelReason,
    OrderStatus,
    PaymentStatus,
)
from src.app.modules.orders.schemas.order_requests import (
    CancelOrderRequest,
    SystemCancelOrderRequest,
)
from src.app.modules.orders.schemas.order_responses import OrderActionResponse

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class OrderActionMixin:
    repository: OrderRepository

    def complete_order(self, user_id: UUID, order_id: str) -> OrderActionResponse:
        """Xác nhận đã nhận hàng (Chuyển sang COMPLETED)."""
        order = self.repository.get_order_by_id(order_id=order_id, user_id=user_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        # Cho phép hoàn thành khi đơn hàng đã giao hàng (DELIVERED) hoặc đang giao (SHIPPING)
        if order.status not in {
            OrderStatus.DELIVERED.value,
            OrderStatus.SHIPPING.value,
        }:
            raise AppException(
                status_code=409,
                message=(
                    f"Chỉ có thể xác nhận hoàn thành khi đơn hàng đang ở trạng thái 'DELIVERED'. "
                    f"Trạng thái hiện tại: '{order.status}'."
                ),
                error_code="INVALID_ORDER_STATE",
            )

        now = datetime.now(UTC)
        updated_order = self.repository.update_order_status(
            order=order,
            new_status=OrderStatus.COMPLETED.value,
            description="Người dùng xác nhận đã nhận hàng thành công.",
            completed_date=now,
        )

        return OrderActionResponse(
            order_id=updated_order.order_id,
            status=OrderStatus.COMPLETED,
            message="Xác nhận nhận hàng thành công. Trạng thái đơn hàng đã được chuyển sang COMPLETED.",
        )

    def cancel_order(
        self,
        user_id: UUID,
        order_id: str,
        request: CancelOrderRequest,
    ) -> OrderActionResponse:
        """
        Khách hàng hủy đơn hàng (CUSTOMER):
        - Kiểm tra quyền sở hữu đơn hàng của user_id.
        - Kiểm tra trạng thái: chỉ cho phép hủy khi ở PENDING hoặc PROCESSING.
        - Kiểm tra trạng thái thanh toán: nếu đã thanh toán (PAID) thì không cho hủy trực tiếp.
        - Xây dựng nội dung cancel_reason chuẩn hóa dựa theo catalog và ghi chú.
        - Hoàn trả lại tồn kho vào bảng sản phẩm.
        - Ghi nhận cancel_reason, cancelled_by_type='CUSTOMER', cancelled_by_id=user_id, cancelled_at=now.
        - Ghi nhật ký vào order_logs.
        """
        order = self.repository.get_order_by_id(order_id=order_id, user_id=user_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        cancellable_statuses = {
            OrderStatus.PENDING.value,
            OrderStatus.PROCESSING.value,
        }
        if order.status not in cancellable_statuses:
            raise AppException(
                status_code=409,
                message=(
                    f"Không thể hủy đơn hàng ở trạng thái '{order.status}'. "
                    "Hệ thống chỉ cho phép hủy đơn khi đơn ở trạng thái PENDING hoặc PROCESSING."
                ),
                error_code="INVALID_ORDER_STATE",
            )

        if order.payment_status == PaymentStatus.PAID.value:
            raise AppException(
                status_code=409,
                message="Đơn hàng đã thanh toán thành công, không thể hủy trực tiếp. Vui lòng liên hệ CSKH để xử lý hoàn tiền.",
                error_code="INVALID_ORDER_STATE",
            )

        # Tách display_reason (lưu vào cancel_reason - hiển thị cho user/FE)
        # và log_reason (đầy đủ mã + chi tiết - audit trail nội bộ)
        reason_code_str = request.reason_code.value
        reason_label = CANCEL_REASON_TEXT.get(reason_code_str, reason_code_str)

        custom_reason = (
            request.custom_reason.strip() if request.custom_reason is not None else ""
        )

        if request.reason_code == CustomerCancelReason.OTHER:
            display_reason = (
                f"Lý do khác: {custom_reason}" if custom_reason else "Lý do khác"
            )
            log_reason = f"[{reason_code_str}] Lý do khác: {custom_reason}"
        elif custom_reason:
            display_reason = f"{reason_label} ({custom_reason})"
            log_reason = (
                f"[{reason_code_str}] {reason_label} (Chi tiết: {custom_reason})"
            )
        else:
            display_reason = reason_label
            log_reason = f"[{reason_code_str}] {reason_label}"

        # 1. Hoàn trả tồn kho cho các sản phẩm trong đơn
        self.repository.restore_inventory(order=order)

        # 2. Cập nhật trạng thái và thông tin hủy
        # cancel_reason lưu display_reason sạch cho FE; log_desc đầy đủ cho audit/admin
        cancelled_now = datetime.now(UTC)
        log_desc = (
            f"Khách hàng hủy đơn hàng. Lý do: {log_reason}. Tồn kho đã được hoàn trả."
        )

        updated_order = self.repository.cancel_order_record(
            order=order,
            cancel_reason=display_reason,
            cancelled_by_type=CancelledByType.CUSTOMER.value,
            cancelled_by_id=user_id,
            cancelled_at=cancelled_now,
            log_description=log_desc,
        )

        return OrderActionResponse(
            order_id=updated_order.order_id,
            status=OrderStatus.CANCELLED,
            message="Hủy đơn hàng thành công và hệ thống đã tự động hoàn trả tồn kho tương ứng.",
            cancel_reason=updated_order.cancel_reason,
            cancelled_by_type=updated_order.cancelled_by_type,
            cancelled_at=updated_order.cancelled_at,
        )

    def system_cancel_order(
        self,
        order_id: str,
        request: SystemCancelOrderRequest,
    ) -> OrderActionResponse:
        """
        Hệ thống tự động hủy đơn hàng (SYSTEM):
        - Hỗ trợ các mã lý do: PAYMENT_TIMEOUT, CONFIRMATION_TIMEOUT.
        - cancelled_by_id sẽ là None vì hành động do hệ thống tự động thực hiện.
        """
        order = self.repository.get_order_by_id(order_id=order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        if order.status in {OrderStatus.COMPLETED.value, OrderStatus.CANCELLED.value}:
            return OrderActionResponse(
                order_id=order.order_id,
                status=OrderStatus(order.status),
                message="Đơn hàng đã kết thúc trước đó, bỏ qua hủy tự động.",
            )

        reason_code_str = request.reason_code.value
        reason_label = CANCEL_REASON_TEXT.get(reason_code_str, reason_code_str)

        note = request.note.strip() if request.note is not None else ""

        if note:
            display_reason = f"{reason_label} ({note})"
            log_reason = f"[{reason_code_str}] {reason_label} ({note})"
        else:
            display_reason = reason_label
            log_reason = f"[{reason_code_str}] {reason_label}"

        # Hoàn tồn kho
        self.repository.restore_inventory(order=order)

        cancelled_now = datetime.now(UTC)
        log_desc = f"Hệ thống tự động hủy đơn hàng. Lý do: {log_reason}."

        updated_order = self.repository.cancel_order_record(
            order=order,
            cancel_reason=display_reason,
            cancelled_by_type=CancelledByType.SYSTEM.value,
            cancelled_by_id=None,
            cancelled_at=cancelled_now,
            log_description=log_desc,
        )

        return OrderActionResponse(
            order_id=updated_order.order_id,
            status=OrderStatus.CANCELLED,
            message="Hệ thống đã tự động hủy đơn hàng.",
            cancel_reason=updated_order.cancel_reason,
            cancelled_by_type=updated_order.cancelled_by_type,
            cancelled_at=updated_order.cancelled_at,
        )
