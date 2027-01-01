from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy import func, or_, tuple_, update
from sqlalchemy.orm import Session

from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    ForbiddenException,
    NotFoundException,
)
from src.app.modules.delivery.helpers import (
    UploadImageFn,
    commit_shipping_transition,
    get_order_with_items,
    get_shipper_area_pairs,
    to_shipper_order_out,
    upload_delivery_proof,
    validate_proof_image,
)
from src.app.modules.delivery.schemas import (
    DELIVERY_FAIL_REASON_LABELS,
    MAX_FAILED_DELIVERY_ATTEMPTS,
    DeliveryFailReason,
    ShipperOrderOut,
)
from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.model import Order, OrderLog


def _ensure_owned_shipping_order(
    db: Session,
    order_id: str,
    shipper_id: UUID,
    action_label: str,
) -> Order:
    """Kiểm tra đơn tồn tại, thuộc quyền shipper và đang ở trạng thái SHIPPING."""
    order = db.get(Order, order_id)
    if not order:
        raise NotFoundException("Đơn hàng", order_id)
    if order.shipper_id != shipper_id:
        raise ForbiddenException(message="Bạn không phụ trách đơn hàng này.")
    if order.status != OrderStatus.SHIPPING.value:
        raise BadRequestException(
            message=f"Chỉ có thể {action_label} cho đơn đang ở trạng thái SHIPPING."
        )
    return order


class DeliveryActionService:
    """Xử lý các thao tác chuyển trạng thái giao hàng cho Shipper."""

    @staticmethod
    def pickup_order(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        enforce_area: bool = True,
    ) -> ShipperOrderOut:
        """Nhận đơn nguyên tử (PROCESSING + chưa có shipper + đúng khu vực) chống race condition."""
        area_pairs: list[tuple[str, str]] = []
        if enforce_area:
            area_pairs = get_shipper_area_pairs(db, shipper_id)
            if not area_pairs:
                raise ForbiddenException(
                    message="Bạn chưa được gán khu vực phụ trách giao hàng. Vui lòng liên hệ quản trị viên.",
                    error_code="SHIPPER_AREA_NOT_ASSIGNED",
                )

        where_clauses: list[Any] = [
            Order.order_id == order_id,
            Order.status == OrderStatus.PROCESSING.value,
            or_(Order.shipper_id.is_(None), Order.shipper_id == shipper_id),
            or_(
                Order.payment_method == PaymentMethod.COD.value,
                Order.payment_status == PaymentStatus.PAID.value,
            ),
        ]
        if enforce_area:
            where_clauses.append(
                tuple_(Order.shipping_province_code, Order.shipping_ward_code).in_(
                    area_pairs
                )
            )

        now_time = datetime.now(UTC)
        stmt = (
            update(Order)
            .where(*where_clauses)
            .values(
                status=OrderStatus.SHIPPING.value,
                shipper_id=shipper_id,
                shipping_at=func.coalesce(Order.shipping_at, now_time),
                updated_at=now_time,
            )
        )
        result = db.execute(stmt)
        if int(getattr(result, "rowcount", 0) or 0) == 0:
            order = db.get(Order, order_id)
            if not order:
                raise NotFoundException("Đơn hàng", order_id)
            if (
                enforce_area
                and order.status == OrderStatus.PROCESSING.value
                and order.shipper_id is None
                and (order.shipping_province_code, order.shipping_ward_code)
                not in set(area_pairs)
            ):
                raise ForbiddenException(
                    message="Đơn hàng không thuộc khu vực phụ trách giao hàng của bạn.",
                    error_code="AREA_NOT_ALLOWED",
                )
            if (
                order.status == OrderStatus.PROCESSING.value
                and order.shipper_id is None
                and order.payment_method != PaymentMethod.COD.value
                and order.payment_status != PaymentStatus.PAID.value
            ):
                raise BadRequestException(
                    message="Đơn thanh toán online chưa được thanh toán, chưa thể nhận giao.",
                    error_code="PAYMENT_REQUIRED",
                )
            raise AppException(
                status_code=409,
                message="Đơn hàng đã có shipper khác nhận hoặc không còn ở trạng thái chờ giao.",
                error_code="ORDER_ALREADY_CLAIMED",
            )

        db.add(
            OrderLog(
                order_id=order_id,
                status=OrderStatus.SHIPPING.value,
                description="Shipper đã nhận đơn và bắt đầu giao hàng",
                extra_data={"action": "PICKUP", "shipper_id": str(shipper_id)},
                user_id=shipper_id,
                log_date=now_time,
            )
        )
        db.commit()

        order = get_order_with_items(db, order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)
        return to_shipper_order_out(order)

    @staticmethod
    async def confirm_delivery(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        proof_image: UploadFile,
        upload_fn: UploadImageFn,
        note: str | None = None,
    ) -> ShipperOrderOut:
        """Xác nhận giao thành công kèm ảnh minh chứng (POD)."""
        await validate_proof_image(proof_image)
        order = _ensure_owned_shipping_order(db, order_id, shipper_id, "xác nhận giao")

        if (
            order.payment_method != PaymentMethod.COD.value
            and order.payment_status != PaymentStatus.PAID.value
        ):
            raise BadRequestException(
                message="Đơn thanh toán online chưa được thanh toán, chưa thể xác nhận giao hàng.",
                error_code="PAYMENT_REQUIRED",
            )

        proof_url = await upload_delivery_proof(proof_image, upload_fn)
        clean_note = note.strip() if note and note.strip() else None
        now_time = datetime.now(UTC)

        update_values: dict[str, Any] = {
            "status": OrderStatus.DELIVERED.value,
            "delivered_at": now_time,
            "delivery_proof_url": proof_url,
            "updated_at": now_time,
        }
        if clean_note is not None:
            update_values["delivery_note"] = clean_note[:500]
        if (
            order.payment_method == PaymentMethod.COD.value
            and order.payment_status != PaymentStatus.PAID.value
        ):
            update_values["payment_status"] = PaymentStatus.PAID.value
            update_values["payment_date"] = now_time

        extra_data: dict[str, Any] = {
            "action": "DELIVERED",
            "delivery_proof_url": proof_url,
            "shipper_id": str(shipper_id),
        }
        if clean_note:
            extra_data["note"] = clean_note

        return commit_shipping_transition(
            db=db,
            order=order,
            shipper_id=shipper_id,
            update_values=update_values,
            log_status=OrderStatus.DELIVERED.value,
            log_description="Shipper đã giao hàng thành công",
            extra_data=extra_data,
            log_date=now_time,
        )

    @staticmethod
    async def report_delivery_failure(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        reason_code: DeliveryFailReason,
        upload_fn: UploadImageFn,
        note: str | None = None,
        proof_image: UploadFile | None = None,
    ) -> ShipperOrderOut:
        """Ghi nhận giao thất bại; < 3 lần trả về PROCESSING, đủ 3 lần chuyển RETURNED."""
        has_image = bool(proof_image and proof_image.filename)
        if has_image and proof_image is not None:
            await validate_proof_image(proof_image)

        order = _ensure_owned_shipping_order(db, order_id, shipper_id, "báo giao thất bại")
        proof_url = (
            await upload_delivery_proof(proof_image, upload_fn)
            if has_image and proof_image is not None
            else None
        )

        reason_label = DELIVERY_FAIL_REASON_LABELS.get(reason_code.value, reason_code.value)
        clean_note = note.strip() if note and note.strip() else None
        formatted_note = f"{reason_label} - {clean_note}" if clean_note else reason_label

        new_fail_count = int(order.failed_delivery_count or 0) + 1
        reached_max = new_fail_count >= MAX_FAILED_DELIVERY_ATTEMPTS
        new_status = OrderStatus.RETURNED.value if reached_max else OrderStatus.PROCESSING.value
        suffix = "Đơn chuyển sang trạng thái hoàn trả." if reached_max else "Đơn được trả về chờ giao lại."
        log_desc = f"Giao hàng thất bại lần {new_fail_count}/{MAX_FAILED_DELIVERY_ATTEMPTS}: {reason_label}. {suffix}"

        now_time = datetime.now(UTC)
        update_values: dict[str, Any] = {
            "status": new_status,
            "shipper_id": shipper_id if reached_max else None,
            "failed_delivery_count": new_fail_count,
            "delivery_note": formatted_note[:500],
            "updated_at": now_time,
        }
        extra_data: dict[str, Any] = {
            "action": "DELIVERY_FAILED",
            "attempt": new_fail_count,
            "max_attempts": MAX_FAILED_DELIVERY_ATTEMPTS,
            "reason_code": reason_code.value,
            "reason_label": reason_label,
            "note": clean_note,
            "returned": reached_max,
            "shipper_id": str(shipper_id),
        }
        if proof_url:
            extra_data["failure_proof_url"] = proof_url

        return commit_shipping_transition(
            db=db,
            order=order,
            shipper_id=shipper_id,
            update_values=update_values,
            log_status=new_status,
            log_description=log_desc,
            extra_data=extra_data,
            log_date=now_time,
        )
