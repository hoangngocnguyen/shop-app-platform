from __future__ import annotations

from decimal import Decimal
from uuid import UUID
from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from src.app.modules.orders.schemas.checkout_schema import (
    CheckoutItemResponse,
    CheckoutPreviewResponse,
)

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class CheckoutReorderMixin:
    repository: OrderRepository

    def reorder(self, user_id: UUID, order_id: str) -> CheckoutPreviewResponse:
        """
        Lấy thông tin các sản phẩm từ đơn hàng cũ để khởi tạo snapshot mua lại.
        Truy xuất đơn giá niêm yết mới nhất và kiểm tra tồn kho tại thời điểm hiện tại.
        """
        # #1. Truy vấn đơn hàng cũ theo order_id và user_id
        past_order = self.repository.get_order_by_id(order_id, user_id=user_id)
        if not past_order:
            raise NotFoundException("Đơn hàng", order_id)

        # #2. Kiểm tra xem đơn hàng cũ có chứa chi tiết sản phẩm nào không
        if not past_order.order_details:
            raise BadRequestException("Đơn hàng cũ không chứa sản phẩm nào.")

        # #3. Lấy danh sách sản phẩm hiện tại từ database dựa theo ID các sản phẩm trong đơn cũ
        product_ids = [d.product_id for d in past_order.order_details]
        current_products = {
            p.product_id: p for p in self.repository.get_products_by_ids(product_ids)
        }

        # #4. Duyệt qua từng chi tiết đơn hàng cũ để kiểm tra tồn kho và xây dựng checkout items
        checkout_items: list[CheckoutItemResponse] = []
        for detail in past_order.order_details:
            product = current_products.get(detail.product_id)
            if not product:
                raise NotFoundException("Sản phẩm trong đơn hàng cũ", detail.product_id)

            if product.quantity < detail.quantity:
                raise AppException(
                    status_code=409,
                    message=f"Sản phẩm '{product.product_name}' không còn đủ tồn kho "
                    f"(yêu cầu {detail.quantity}, hiện có {product.quantity}).",
                    error_code="INSUFFICIENT_STOCK",
                )

            checkout_items.append(self._build_checkout_item(product, detail.quantity))

        # #5. Tính tổng tiền tạm tính cho toàn bộ danh sách sản phẩm mua lại
        subtotal = sum((item.total_price for item in checkout_items), Decimal("0.00"))

        # #6. Trả về CheckoutPreviewResponse cho phiên mua lại
        return CheckoutPreviewResponse(
            items=checkout_items,
            subtotal=subtotal,
        )
