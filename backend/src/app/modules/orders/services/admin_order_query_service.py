from __future__ import annotations

from decimal import Decimal
from typing import Any
from src.app.core.exceptions import NotFoundException
from src.app.core.pagination import PaginatedResponse
from src.app.modules.orders.enums.order_enums import (
    ORDER_STATUS_LABELS,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.schemas.checkout_schema import CheckoutItemResponse
from src.app.modules.orders.schemas.order_responses import (
    AdminOrderDetailResponse,
    AdminOrderSummaryResponse,
    OrderItemSummaryResponse,
    OrderLogResponse,
    OrderStatusCountDTO,
)

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


def _safe_order_status(val: Any) -> OrderStatus:
    if isinstance(val, OrderStatus):
        return val
    try:
        return OrderStatus(str(val))
    except (ValueError, TypeError):
        return OrderStatus.PENDING

def _safe_payment_method(val: Any) -> PaymentMethod:
    if isinstance(val, PaymentMethod):
        return val
    try:
        return PaymentMethod(str(val))
    except (ValueError, TypeError):
        return PaymentMethod.COD

def _safe_payment_status(val: Any) -> PaymentStatus:
    if isinstance(val, PaymentStatus):
        return val
    try:
        return PaymentStatus(str(val))
    except (ValueError, TypeError):
        if str(val).upper() in ("CANCELLED", "CANCELED"):
            return PaymentStatus.FAILED
        return PaymentStatus.PENDING

class AdminOrderQueryMixin:
    repository: OrderRepository

    def get_admin_orders(
        self,
        order_status: OrderStatus | None = None,
        payment_method: PaymentMethod | None = None,
        payment_status: PaymentStatus | None = None,
        search: str | None = None,
        sort_by: str = "order_date_desc",
        page: int = 1,
        page_size: int = 10,
    ) -> PaginatedResponse[AdminOrderSummaryResponse]:
        """
        Lấy danh sách tất cả đơn hàng cho Admin (hỗ trợ phân trang, lọc và tìm kiếm đa năng).
        # Bước 1: Query CSDL qua repository với các tiêu chí lọc
        # Bước 2: Format dữ liệu đầu ra sang AdminOrderSummaryResponse
        # Bước 3: Đóng gói PaginatedResponse chuẩn hóa
        """
        status_filter = order_status.value if order_status else None
        method_filter = payment_method.value if payment_method else None
        payment_status_filter = payment_status.value if payment_status else None

        orders, total_items, total_pages = self.repository.get_admin_orders_paginated(
            status=status_filter,
            payment_method=method_filter,
            payment_status=payment_status_filter,
            search=search,
            sort_by=sort_by,
            page=page,
            page_size=page_size,
        )

        items_response: list[AdminOrderSummaryResponse] = []
        for order in orders:
            item_summaries: list[OrderItemSummaryResponse] = []
            for detail in order.order_details:
                prod = detail.product
                item_summaries.append(
                    OrderItemSummaryResponse(
                        product_id=detail.product_id,
                        product_name=prod.product_name if prod else f"Sản phẩm #{detail.product_id}",
                        product_image=prod.image_src if prod and prod.image_src else None,
                        original_price=prod.price if prod else None,
                        price=detail.price,
                        quantity=detail.quantity,
                        total_price=detail.price * detail.quantity,
                    )
                )

            customer_name = None
            customer_email = None
            if order.user:
                customer_name = order.user.name or order.user.username
                customer_email = order.user.email

            items_response.append(
                AdminOrderSummaryResponse(
                    order_id=order.order_id,
                    user_id=order.user_id,
                    customer_name=customer_name,
                    customer_email=customer_email,
                    shipper_id=order.shipper_id,
                    shipper_name=(
                        order.shipper.name or order.shipper.username
                        if order.shipper
                        else None
                    ),
                    shipping_recipient_name=order.shipping_recipient_name,
                    shipping_phone=order.shipping_phone,
                    shipping_province_name=order.shipping_province_name,
                    status=_safe_order_status(order.status),
                    payment_method=_safe_payment_method(order.payment_method),
                    payment_status=_safe_payment_status(order.payment_status),
                    payment_date=order.payment_date,
                    total=order.total,
                    total_amount=order.total,
                    total_items=sum(detail.quantity for detail in order.order_details) or 1,
                    order_date=order.order_date,
                    created_at=order.order_date,
                    delivered_at=order.delivered_at,
                    shipping_at=order.shipping_at,
                    cancel_reason=order.cancel_reason,
                    cancelled_by_type=order.cancelled_by_type,
                    items=item_summaries,
                )
            )

        return PaginatedResponse[AdminOrderSummaryResponse](
            items=items_response,
            total=total_items,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_order_status_statistics(self) -> list[OrderStatusCountDTO]:
        """
        Thống kê số lượng đơn hàng theo từng trạng thái phục vụ hiển thị badge trên Tab Admin.
        # Bước 1: Đếm số lượng theo trạng thái từ repository
        # Bước 2: Tạo thống kê cho tất cả các trạng thái và tổng số đơn (ALL)
        """
        counts = self.repository.count_orders_by_statuses()
        total_all = sum(counts.values())

        stats: list[OrderStatusCountDTO] = [
            OrderStatusCountDTO(
                status="ALL",
                label="Tất cả đơn hàng",
                label_vi="Tất cả đơn hàng",
                count=total_all,
            )
        ]

        for s in OrderStatus:
            stats.append(
                OrderStatusCountDTO(
                    status=s.value,
                    label=ORDER_STATUS_LABELS.get(s.value, s.value),
                    label_vi=ORDER_STATUS_LABELS.get(s.value, s.value),
                    count=counts.get(s.value, 0),
                )
            )

        return stats

    def get_admin_order_detail(self, order_id: str) -> AdminOrderDetailResponse:
        """
        Lấy thông tin chi tiết một đơn hàng bất kỳ cho Admin.
        # Bước 1: Lấy đơn hàng từ CSDL kèm items, logs, user
        # Bước 2: Kiểm tra tồn tại
        # Bước 3: Format sang OrderDetailResponse
        """
        order = self.repository.get_admin_order_by_id(order_id=order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        checkout_items: list[CheckoutItemResponse] = []
        for detail in order.order_details:
            prod = detail.product
            checkout_items.append(
                CheckoutItemResponse(
                    product_id=detail.product_id,
                    product_name=prod.product_name if prod else f"Sản phẩm #{detail.product_id}",
                    product_image=prod.image_src if prod and prod.image_src else None,
                    price=detail.price,
                    quantity=detail.quantity,
                    total_price=detail.price * detail.quantity,
                )
            )

        order_logs_response: list[OrderLogResponse] = [
            OrderLogResponse(
                status=log.status,
                note=log.description,
                timestamp=log.log_date,
            )
            for log in order.order_logs
        ]

        subtotal = sum((item.total_price for item in checkout_items), Decimal("0.00"))

        return AdminOrderDetailResponse(
            order_id=order.order_id,
            user_id=order.user_id,
            payment_method=_safe_payment_method(order.payment_method),
            payment_status=_safe_payment_status(order.payment_status),
            status=_safe_order_status(order.status),
            address_id=order.address_id,
            shipping_recipient_name=order.shipping_recipient_name,
            shipping_phone=order.shipping_phone,
            shipping_province_name=order.shipping_province_name,
            shipping_ward_name=order.shipping_ward_name,
            shipping_address_line=order.shipping_address_line,
            note=order.note,
            order_details=checkout_items,
            order_logs=order_logs_response,
            subtotal=subtotal,
            shipping_fee=Decimal("0.00"),
            total_amount=order.total,
            created_at=order.order_date,
            estimated_delivery_date=order.estimated_delivery_date,
            delivered_at=order.delivered_at,
            shipper_id=order.shipper_id,
            shipper_name=(
                order.shipper.name or order.shipper.username
                if order.shipper
                else None
            ),
            shipping_at=order.shipping_at,
            cancel_reason=order.cancel_reason,
            cancelled_by_type=order.cancelled_by_type,
            cancelled_by_id=order.cancelled_by_id,
            cancelled_at=order.cancelled_at,
        )
