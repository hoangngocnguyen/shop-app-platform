from collections.abc import Awaitable, Callable
from decimal import Decimal
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import UploadFile
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session, joinedload, selectinload

from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from src.app.modules.delivery.schemas import (
    ShipperAreaOut,
    ShipperOrderItemOut,
    ShipperOrderOut,
)
from src.app.modules.media.cloudinary_folders import DELIVERY_PROOF
from src.app.modules.orders.enums.order_enums import OrderStatus
from src.app.modules.orders.model import Order, OrderDetail, OrderLog
from src.app.modules.orders.order_utils import get_order_address
from src.app.modules.shipper.model import ShipperArea

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5MB
VIETNAM_TZ = ZoneInfo("Asia/Ho_Chi_Minh")

UploadImageFn = Callable[..., Awaitable[dict[str, Any]]]


def order_with_items_options():
    """Eager-load order_details và product để tránh N+1 query."""
    return selectinload(Order.order_details).joinedload(OrderDetail.product)


def get_order_with_items(db: Session, order_id: str) -> Order | None:
    """Lấy đơn hàng kèm danh sách sản phẩm theo order_id."""
    stmt = (
        select(Order)
        .options(order_with_items_options())
        .where(Order.order_id == order_id)
    )
    return db.scalar(stmt)


def build_order_search_filter(q: str | None):
    """Tạo điều kiện tìm kiếm đơn theo mã đơn, người nhận, SĐT và địa chỉ."""
    if not q or not q.strip():
        return None
    keyword = q.strip()
    order_id_keyword = keyword.lstrip("#").strip()
    filters = [
        Order.shipping_recipient_name.ilike(f"%{keyword}%"),
        Order.shipping_phone.ilike(f"%{keyword}%"),
        Order.shipping_address_line.ilike(f"%{keyword}%"),
        Order.shipping_ward_name.ilike(f"%{keyword}%"),
        Order.shipping_province_name.ilike(f"%{keyword}%"),
    ]
    if order_id_keyword:
        filters.append(Order.order_id.ilike(f"%{order_id_keyword}%"))
    return or_(*filters)


async def validate_proof_image(proof_image: UploadFile) -> None:
    """Kiểm tra định dạng (JPG/PNG/WEBP) và dung lượng tối đa 5MB cho ảnh minh chứng."""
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


async def upload_delivery_proof(
    proof_image: UploadFile,
    upload_fn: UploadImageFn,
) -> str:
    """Upload ảnh minh chứng giao hàng và trả về URL bảo mật."""
    upload_res = await upload_fn(proof_image, folder=DELIVERY_PROOF)
    proof_url = upload_res.get("url")
    if not proof_url:
        raise AppException(
            status_code=500,
            message="Không nhận được đường dẫn ảnh minh chứng từ dịch vụ lưu trữ.",
            error_code="MEDIA_UPLOAD_FAILED",
        )
    return str(proof_url)


def get_shipper_areas(db: Session, shipper_id: UUID) -> list[ShipperAreaOut]:
    """Lấy danh sách khu vực (tỉnh/phường) đã phân công cho shipper."""
    stmt = (
        select(ShipperArea)
        .options(joinedload(ShipperArea.province), joinedload(ShipperArea.ward))
        .where(ShipperArea.shipper_id == shipper_id)
        .order_by(ShipperArea.province_code.asc(), ShipperArea.ward_code.asc())
    )
    rows = list(db.scalars(stmt).all())
    return [
        ShipperAreaOut(
            id=row.id,
            shipper_id=row.shipper_id,
            province_code=row.province_code,
            province_name=row.province.name if row.province else None,
            ward_code=row.ward_code,
            ward_name=row.ward.name if row.ward else None,
            created_at=row.created_at,
        )
        for row in rows
    ]


def get_shipper_area_pairs(db: Session, shipper_id: UUID) -> list[tuple[str, str]]:
    """Lấy danh sách cặp (province_code, ward_code) shipper được phụ trách."""
    stmt = select(ShipperArea.province_code, ShipperArea.ward_code).where(
        ShipperArea.shipper_id == shipper_id
    )
    return [(str(prov), str(ward)) for prov, ward in db.execute(stmt).all()]


def to_shipper_order_out(
    order: Order,
    include_customer_details: bool = True,
) -> ShipperOrderOut:
    """Chuyển đổi ORM Order sang DTO cho Shipper kèm danh sách kiện hàng."""
    items: list[ShipperOrderItemOut] = []
    total_items = 0
    for detail in order.order_details or []:
        product = detail.product
        product_name = (
            product.product_name
            if product and product.product_name
            else f"Sản phẩm #{detail.product_id}"
        )
        product_image = product.image_src if product and product.image_src else None
        qty = int(detail.quantity or 0)
        total_items += qty
        items.append(
            ShipperOrderItemOut(
                product_id=detail.product_id,
                product_name=product_name,
                product_image=product_image,
                quantity=qty,
                price=Decimal(str(detail.price)),
            )
        )

    return ShipperOrderOut(
        id=order.order_id,
        order_code=order.order_id,
        status=order.status,
        recipient_name=order.shipping_recipient_name if include_customer_details else "",
        recipient_phone=order.shipping_phone if include_customer_details else "",
        shipping_address=get_order_address(order) if include_customer_details else "",
        shipping_province_code=order.shipping_province_code,
        shipping_province_name=order.shipping_province_name,
        shipping_ward_code=order.shipping_ward_code,
        shipping_ward_name=order.shipping_ward_name,
        total_amount=order.total,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        shipper_id=order.shipper_id,
        shipping_at=order.shipping_at,
        delivered_at=order.delivered_at,
        delivery_proof_url=order.delivery_proof_url,
        failed_delivery_count=int(order.failed_delivery_count or 0),
        delivery_note=order.delivery_note,
        customer_note=order.note,
        items=items,
        total_items=total_items,
        created_at=order.order_date,
    )


def commit_shipping_transition(
    db: Session,
    order: Order,
    shipper_id: Any,
    update_values: dict[str, Any],
    log_status: str,
    log_description: str,
    extra_data: dict[str, Any],
    log_date: Any,
) -> ShipperOrderOut:
    """Thực thi cập nhật nguyên tử đơn đang SHIPPING, ghi OrderLog và trả DTO mới nhất."""
    stmt = (
        update(Order)
        .where(
            Order.order_id == order.order_id,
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
            order_id=order.order_id,
            status=log_status,
            description=log_description[:255],
            extra_data=extra_data,
            user_id=shipper_id,
            log_date=log_date,
        )
    )
    db.commit()

    db.expire(order)
    updated_order = get_order_with_items(db, order.order_id)
    if not updated_order:
        raise NotFoundException("Đơn hàng", order.order_id)
    return to_shipper_order_out(updated_order)
