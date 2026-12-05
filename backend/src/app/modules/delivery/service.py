from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    ForbiddenException,
    NotFoundException,
)
from src.app.modules.delivery.schemas import ShipperOrderOut
from src.app.modules.media.cloudinary_folders import DELIVERY_PROOF
from src.app.modules.media.service import MediaService
from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.model import Order, OrderLog
from src.app.modules.orders.order_utils import get_order_address

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5MB


def to_shipper_order_out(order: Order) -> ShipperOrderOut:
    """Chuyển đổi ORM Order sang DTO cho Shipper."""
    return ShipperOrderOut(
        id=order.order_id,
        order_code=order.order_id,
        status=order.status,
        recipient_name=order.shipping_recipient_name,
        recipient_phone=order.shipping_phone,
        shipping_address=get_order_address(order),
        total_amount=order.total,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        shipper_id=order.shipper_id,
        shipping_at=order.shipping_at,
        delivered_at=order.delivered_at,
        delivery_proof_url=order.delivery_proof_url,
        created_at=order.order_date,
    )


class DeliveryService:
    """Service xử lý nghiệp vụ nhận giao đơn và xác nhận giao hàng cho Shipper."""

    @staticmethod
    def get_available_orders(
        db: Session,
        q: str | None,
        page: int,
        limit: int,
    ) -> tuple[list[ShipperOrderOut], int]:
        filters = [
            Order.status.in_(
                [OrderStatus.PROCESSING.value, OrderStatus.SHIPPING.value]
            ),
            Order.shipper_id.is_(None),
            or_(
                Order.payment_method == PaymentMethod.COD.value,
                Order.payment_status == PaymentStatus.PAID.value,
            ),
        ]
        if q and q.strip():
            kw = f"%{q.strip()}%"
            filters.append(
                or_(
                    Order.order_id.ilike(kw),
                    Order.shipping_recipient_name.ilike(kw),
                    Order.shipping_phone.ilike(kw),
                    Order.shipping_address_line.ilike(kw),
                    Order.shipping_ward_name.ilike(kw),
                    Order.shipping_province_name.ilike(kw),
                )
            )

        total = int(db.scalar(select(func.count(Order.order_id)).where(*filters)) or 0)
        stmt = (
            select(Order)
            .where(*filters)
            .order_by(Order.order_date.asc())
            .offset((page - 1) * limit)
            .limit(limit)
        )
        items = list(db.scalars(stmt).all())
        return [to_shipper_order_out(order) for order in items], total

    @staticmethod
    def pickup_order(
        db: Session,
        order_id: str,
        shipper_id: UUID,
    ) -> ShipperOrderOut:
        # Cập nhật nguyên tử chống race condition khi nhiều shipper cùng bấm nhận đơn
        now_time = datetime.now(UTC)
        stmt = (
            update(Order)
            .where(
                Order.order_id == order_id,
                Order.status.in_(
                    [OrderStatus.PROCESSING.value, OrderStatus.SHIPPING.value]
                ),
                Order.shipper_id.is_(None),
                or_(
                    Order.payment_method == PaymentMethod.COD.value,
                    Order.payment_status == PaymentStatus.PAID.value,
                ),
            )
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
                order.status
                in {OrderStatus.PROCESSING.value, OrderStatus.SHIPPING.value}
                and order.shipper_id is None
                and order.payment_method != PaymentMethod.COD.value
                and order.payment_status != PaymentStatus.PAID.value
            ):
                raise BadRequestException(
                    message=(
                        "Đơn thanh toán online chưa được thanh toán, "
                        "chưa thể nhận giao."
                    ),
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
                user_id=shipper_id,
                log_date=now_time,
            )
        )
        db.commit()

        order = db.get(Order, order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)
        return to_shipper_order_out(order)

    @staticmethod
    def get_my_orders(
        db: Session,
        shipper_id: UUID,
        status_filter: str | None,
        page: int,
        limit: int,
    ) -> tuple[list[ShipperOrderOut], int]:
        filters = [Order.shipper_id == shipper_id]
        normalized = status_filter.strip().upper() if status_filter else None
        if normalized in {OrderStatus.SHIPPING.value, OrderStatus.DELIVERED.value}:
            filters.append(Order.status == normalized)
        else:
            filters.append(
                Order.status.in_(
                    [OrderStatus.SHIPPING.value, OrderStatus.DELIVERED.value]
                )
            )

        total = int(db.scalar(select(func.count(Order.order_id)).where(*filters)) or 0)
        stmt = (
            select(Order)
            .where(*filters)
            .order_by(Order.shipping_at.desc().nullslast(), Order.order_date.desc())
            .offset((page - 1) * limit)
            .limit(limit)
        )
        items = list(db.scalars(stmt).all())
        return [to_shipper_order_out(order) for order in items], total

    @staticmethod
    async def confirm_delivery(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        proof_image: UploadFile,
    ) -> ShipperOrderOut:
        if not proof_image or proof_image.content_type not in ALLOWED_IMAGE_TYPES:
            raise BadRequestException(
                message="Bắt buộc tải lên ảnh minh chứng định dạng JPG, PNG hoặc WEBP."
            )

        content = await proof_image.read()
        if not content or len(content) > MAX_IMAGE_SIZE:
            raise BadRequestException(
                message="Ảnh minh chứng không hợp lệ hoặc vượt quá 5MB."
            )
        await proof_image.seek(0)

        order = db.get(Order, order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)
        if order.shipper_id != shipper_id:
            raise ForbiddenException(
                message="Bạn không phụ trách đơn hàng này."
            )
        if order.status != OrderStatus.SHIPPING.value:
            raise BadRequestException(
                message="Chỉ có thể xác nhận giao đơn đang ở trạng thái SHIPPING."
            )
        if (
            order.payment_method != PaymentMethod.COD.value
            and order.payment_status != PaymentStatus.PAID.value
        ):
            raise BadRequestException(
                message=(
                    "Đơn thanh toán online chưa được thanh toán, "
                    "chưa thể xác nhận giao hàng."
                ),
                error_code="PAYMENT_REQUIRED",
            )

        upload_res = await MediaService.upload_image(
            proof_image, folder=DELIVERY_PROOF
        )
        proof_url = upload_res.get("url")
        if not proof_url:
            raise AppException(
                status_code=500,
                message="Không nhận được đường dẫn ảnh minh chứng từ dịch vụ lưu trữ.",
                error_code="MEDIA_UPLOAD_FAILED",
            )

        now_time = datetime.now(UTC)
        update_values: dict[str, Any] = {
            "status": OrderStatus.DELIVERED.value,
            "delivered_at": now_time,
            "delivery_proof_url": proof_url,
            "updated_at": now_time,
        }
        if (
            order.payment_method == PaymentMethod.COD.value
            and order.payment_status != PaymentStatus.PAID.value
        ):
            update_values["payment_status"] = PaymentStatus.PAID.value
            update_values["payment_date"] = now_time

        stmt = (
            update(Order)
            .where(
                Order.order_id == order_id,
                Order.shipper_id == shipper_id,
                Order.status == OrderStatus.SHIPPING.value,
            )
            .values(**update_values)
        )
        res = db.execute(stmt)
        if int(getattr(res, "rowcount", 0) or 0) == 0:
            raise AppException(
                status_code=409,
                message="Trạng thái đơn hàng đã thay đổi.",
                error_code="INVALID_ORDER_STATE",
            )

        db.add(
            OrderLog(
                order_id=order_id,
                status=OrderStatus.DELIVERED.value,
                description="Shipper đã giao hàng thành công",
                extra_data={"delivery_proof_url": proof_url},
                user_id=shipper_id,
                log_date=now_time,
            )
        )
        db.commit()

        db.expire(order)
        updated_order = db.get(Order, order_id)
        if not updated_order:
            raise NotFoundException("Đơn hàng", order_id)
        return to_shipper_order_out(updated_order)
