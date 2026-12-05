from __future__ import annotations

from decimal import Decimal
from uuid import UUID
from pydantic import HttpUrl
from src.app.core.exceptions import NotFoundException
from src.app.core.pagination import paginate_list
from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.schemas.checkout_schema import CheckoutItemResponse
from src.app.modules.orders.schemas.order_responses import (
    OrderDetailResponse,
    OrderItemSummaryResponse,
    OrderListResponse,
    OrderLogResponse,
    OrderSummaryResponse,
)

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class OrderQueryMixin:
    repository: OrderRepository

    def get_orders(
        self,
        user_id: UUID,
        order_status: OrderStatus | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 10,
    ) -> OrderListResponse:
        """Lấy danh sách lịch sử đơn hàng của người dùng hiện tại (hỗ trợ phân trang và lọc)."""
        status_val = order_status.value if order_status else None
        orders, total_items, _ = self.repository.get_user_orders_paginated(
            user_id=user_id,
            status=status_val,
            search=search,
            page=page,
            page_size=page_size,
        )

        summary_items: list[OrderSummaryResponse] = []
        for o in orders:
            order_items: list[OrderItemSummaryResponse] = []
            total_qty = 0
            for d in o.order_details:
                total_qty += d.quantity
                p = d.product
                p_name = p.product_name if p else f"Sản phẩm #{d.product_id}"
                img_url = None
                if (
                    p
                    and p.image_src
                    and p.image_src.startswith(("http://", "https://"))
                ):
                    img_url = HttpUrl(p.image_src)

                price_dec = Decimal(str(d.price))
                item_total_price = price_dec * d.quantity

                # Giá gốc (giá niêm yết cũ) hiển thị gạch ngang nếu có giảm giá
                orig_price = None
                if p and p.price is not None:
                    prod_price = Decimal(str(p.price))
                    if prod_price > price_dec:
                        orig_price = prod_price

                order_items.append(
                    OrderItemSummaryResponse(
                        product_id=d.product_id,
                        product_name=p_name,
                        product_image=img_url,
                        original_price=orig_price,
                        price=price_dec,
                        quantity=d.quantity,
                        total_price=item_total_price,
                    )
                )

            payment_method_enum = PaymentMethod.COD
            if (
                o.payment_method
                and o.payment_method in PaymentMethod._value2member_map_
            ):
                payment_method_enum = PaymentMethod(o.payment_method)

            payment_status_enum = PaymentStatus.PENDING
            if (
                o.payment_status
                and o.payment_status in PaymentStatus._value2member_map_
            ):
                payment_status_enum = PaymentStatus(o.payment_status)

            status_enum = OrderStatus.PENDING
            if o.status and o.status in OrderStatus._value2member_map_:
                status_enum = OrderStatus(o.status)

            summary_items.append(
                OrderSummaryResponse(
                    order_id=o.order_id,
                    status=status_enum,
                    payment_method=payment_method_enum,
                    payment_status=payment_status_enum,
                    total_amount=Decimal(str(o.total)),
                    total_items=total_qty,
                    created_at=o.order_date,
                    cancel_reason=o.cancel_reason,
                    cancelled_by_type=o.cancelled_by_type,
                    cancelled_at=o.cancelled_at,
                    items=order_items,
                )
            )

        paginated = paginate_list(
            items=summary_items,
            total=total_items,
            page=page,
            page_size=page_size,
        )
        raw_counts = self.repository.count_orders_by_statuses_for_user(user_id=user_id)
        status_counts = {
            "ALL": sum(raw_counts.values()),
            **{status.value: raw_counts.get(status.value, 0) for status in OrderStatus},
        }
        return OrderListResponse(**paginated.model_dump(), status_counts=status_counts)

    def get_order_detail(self, user_id: UUID, order_id: str) -> OrderDetailResponse:
        """Xem chi tiết đơn hàng, snapshot địa chỉ, sản phẩm, nhật ký trạng thái và thông tin hủy đơn."""
        order = self.repository.get_order_by_id(order_id=order_id, user_id=user_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        items_response: list[CheckoutItemResponse] = []
        subtotal = Decimal("0.00")
        for detail in order.order_details:
            p = detail.product
            img_url = None
            p_name = p.product_name if p else f"Sản phẩm #{detail.product_id}"
            if p and p.image_src and p.image_src.startswith(("http://", "https://")):
                img_url = HttpUrl(p.image_src)

            price_dec = Decimal(str(detail.price))
            total_item_price = price_dec * detail.quantity
            subtotal += total_item_price

            items_response.append(
                CheckoutItemResponse(
                    product_id=detail.product_id,
                    product_name=p_name,
                    product_image=img_url,
                    price=price_dec,
                    quantity=detail.quantity,
                    total_price=total_item_price,
                )
            )

        logs_response: list[OrderLogResponse] = []
        for log in sorted(order.order_logs, key=lambda l: l.log_date):
            log_status: OrderStatus | str = OrderStatus.PENDING
            if log.status and log.status in OrderStatus._value2member_map_:
                log_status = OrderStatus(log.status)
            elif log.status:
                log_status = log.status

            logs_response.append(
                OrderLogResponse(
                    status=log_status,
                    note=log.description,
                    timestamp=log.log_date,
                )
            )

        shipping_fee = max(Decimal("0.00"), Decimal(str(order.total)) - subtotal)

        payment_status_enum = PaymentStatus.PENDING
        if (
            order.payment_status
            and order.payment_status in PaymentStatus._value2member_map_
        ):
            payment_status_enum = PaymentStatus(order.payment_status)

        payment_method_enum = PaymentMethod.COD
        if (
            order.payment_method
            and order.payment_method in PaymentMethod._value2member_map_
        ):
            payment_method_enum = PaymentMethod(order.payment_method)

        return OrderDetailResponse(
            order_id=order.order_id,
            user_id=order.user_id,
            payment_method=payment_method_enum,
            payment_status=payment_status_enum,
            status=OrderStatus(order.status),
            address_id=order.address_id,
            shipping_recipient_name=order.shipping_recipient_name,
            shipping_phone=order.shipping_phone,
            shipping_province_name=order.shipping_province_name,
            shipping_ward_name=order.shipping_ward_name,
            shipping_address_line=order.shipping_address_line,
            note=order.note,
            order_details=items_response,
            order_logs=logs_response,
            subtotal=subtotal,
            shipping_fee=shipping_fee,
            total_amount=Decimal(str(order.total)),
            created_at=order.order_date,
            estimated_delivery_date=order.estimated_delivery_date,
            delivered_at=order.delivered_at,
            cancel_reason=order.cancel_reason,
            cancelled_by_type=order.cancelled_by_type,
            cancelled_by_id=order.cancelled_by_id,
            cancelled_at=order.cancelled_at,
        )
