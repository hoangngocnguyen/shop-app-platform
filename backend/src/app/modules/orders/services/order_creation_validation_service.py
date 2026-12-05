from __future__ import annotations

from decimal import Decimal
from uuid import UUID
from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from src.app.modules.orders.enums.order_enums import CheckoutType
from src.app.modules.orders.schemas.order_requests import CreateOrderRequest
from src.app.modules.shipping_addresses.model import ShippingAddress

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository

RequestedOrderItems = dict[int, tuple[int, Decimal]]


class OrderRequestValidationMixin:
    repository: OrderRepository
    def _validate_order_request(
        self,
        user_id: UUID,
        request: CreateOrderRequest,
    ) -> tuple[ShippingAddress, RequestedOrderItems]:
        address = self.repository.get_shipping_address(
            address_id=request.address_id,
            user_id=user_id,
        )
        if not address:
            raise NotFoundException("Địa chỉ giao hàng", request.address_id)

        requested: RequestedOrderItems = {}
        for item in request.items:
            if item.product_id in requested:
                raise BadRequestException(
                    f"Không được lặp product_id {item.product_id} trong danh sách items."
                )
            requested[item.product_id] = (item.quantity, item.price)

        if request.checkout_type != CheckoutType.CART:
            return address, requested

        cart_item_ids = request.cart_item_ids or []
        selected_items = self.repository.get_cart_items_for_user(
            user_id=user_id,
            cart_item_ids=cart_item_ids,
            for_update=True,
        )
        found_ids = {item.cart_item_id for item in selected_items}
        missing_ids = [item_id for item_id in cart_item_ids if item_id not in found_ids]
        if missing_ids:
            raise NotFoundException("Sản phẩm trong giỏ hàng", missing_ids[0])

        cart_quantities: dict[int, int] = {}
        for item in selected_items:
            cart_quantities[item.product_id] = (
                cart_quantities.get(item.product_id, 0) + item.quantity
            )
        requested_quantities = {
            product_id: quantity for product_id, (quantity, _) in requested.items()
        }
        if cart_quantities != requested_quantities:
            raise AppException(
                status_code=409,
                message=(
                    "Sản phẩm hoặc số lượng trong giỏ hàng đã thay đổi. "
                    "Vui lòng tải lại checkout."
                ),
                error_code="CART_CHANGED",
            )

        return address, requested
