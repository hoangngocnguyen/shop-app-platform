from __future__ import annotations

from decimal import Decimal
from uuid import UUID
from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.flash_sales.pricing import resolve_effective_price
from src.app.modules.flash_sales.repository import FlashSaleRepository
from src.app.modules.orders.enums.order_enums import PaymentMethod
from src.app.modules.orders.model import OrderDetail
from src.app.modules.orders.schemas.order_requests import CreateOrderRequest
from src.app.modules.orders.services.order_creation_validation_service import RequestedOrderItems

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class OrderItemPricingMixin:
    repository: OrderRepository

    def _prepare_order_details(
        self,
        user_id: UUID,
        request: CreateOrderRequest,
        requested: RequestedOrderItems,
        reserved_redis: list[tuple[int, int]],
    ) -> tuple[list[OrderDetail], Decimal, bool]:
        db = getattr(self.repository, "db", None)
        flash_sale_repository = FlashSaleRepository(db) if db is not None else None
        product_ids = sorted(requested)
        active_flash_sales = (
            flash_sale_repository.get_active_items_for_products(
                product_ids,
                for_update=True,
                include_sold_out=True,
            )
            if flash_sale_repository is not None
            else {}
        )

        details: list[OrderDetail] = []
        subtotal = Decimal("0.00")
        has_flash_sale = False

        for product_id in product_ids:
            quantity, snapshot_price = requested[product_id]
            product = self.repository.get_product_by_id(product_id, for_update=True)
            if not product:
                raise NotFoundException("Sản phẩm", product_id)
            if product.quantity < quantity:
                raise AppException(
                    status_code=409,
                    message=(
                        f"Sản phẩm '{product.product_name}' không còn đủ số lượng tồn kho "
                        f"tại thời điểm xác nhận tạo đơn hàng (còn {product.quantity}, yêu cầu {quantity})."
                    ),
                    error_code="INSUFFICIENT_STOCK",
                )

            flash_sale_item = active_flash_sales.get(product_id)
            purchased = (
                flash_sale_repository.get_user_purchased_count(
                    flash_sale_item.flash_sale_item_id,
                    user_id,
                )
                if flash_sale_repository is not None and flash_sale_item is not None
                else 0
            )
            pricing = resolve_effective_price(
                product,
                flash_sale_item,
                purchased,
                quantity,
            )
            is_flash_sale = False
            flash_sale_item_id = None

            if (
                flash_sale_repository is not None
                and flash_sale_item is not None
                and pricing.is_flash_sale_applied
                and pricing.effective_price == snapshot_price
            ):
                if not flash_sale_item.allow_cod and request.payment_method == PaymentMethod.COD:
                    raise BadRequestException(
                        message=(
                            f"Sản phẩm Flash Sale '{product.product_name}' chỉ hỗ trợ "
                            "thanh toán trực tuyến, không hỗ trợ COD."
                        ),
                        error_code="FLASH_SALE_COD_NOT_ALLOWED",
                    )

                reservation = FlashSaleRedisService.reserve_item(
                    flash_sale_item_id=flash_sale_item.flash_sale_item_id,
                    user_id=str(user_id),
                    quantity=quantity,
                    limit_per_user=flash_sale_item.limit_per_user,
                )
                if reservation == -1:
                    raise AppException(
                        status_code=409,
                        message=f"Suất Flash Sale cho '{product.product_name}' đã hết.",
                        error_code="FLASH_SALE_SOLD_OUT",
                    )
                if reservation == -2:
                    raise BadRequestException(
                        message=(
                            f"Bạn đã vượt quá giới hạn mua ({flash_sale_item.limit_per_user} "
                            f"sản phẩm) cho deal '{product.product_name}'."
                        ),
                        error_code="FLASH_SALE_LIMIT_EXCEEDED",
                    )
                if reservation == 1:
                    reserved_redis.append((flash_sale_item.flash_sale_item_id, quantity))
                else:
                    purchased = flash_sale_repository.get_user_purchased_count(
                        flash_sale_item.flash_sale_item_id,
                        user_id,
                    )
                    if purchased + quantity > flash_sale_item.limit_per_user:
                        raise BadRequestException(
                            message=(
                                f"Bạn đã vượt quá giới hạn mua ({flash_sale_item.limit_per_user} "
                                f"sản phẩm) cho deal '{product.product_name}'."
                            ),
                            error_code="FLASH_SALE_LIMIT_EXCEEDED",
                        )

                if not flash_sale_repository.atomic_increment_flash_sold(
                    flash_sale_item.flash_sale_item_id,
                    quantity,
                ):
                    raise AppException(
                        status_code=409,
                        message=f"Suất Flash Sale cho '{product.product_name}' vừa hết.",
                        error_code="FLASH_SALE_SOLD_OUT",
                    )

                unit_price = Decimal(str(flash_sale_item.flash_price))
                is_flash_sale = True
                flash_sale_item_id = flash_sale_item.flash_sale_item_id
                has_flash_sale = True
            else:
                unit_price = self._determine_effective_price(product)
                if unit_price != snapshot_price:
                    raise AppException(
                        status_code=409,
                        message=(
                            f"Đơn giá hiện tại trên Database của sản phẩm '{product.product_name}' "
                            f"({unit_price}) khác với giá trong snapshot checkout ({snapshot_price})."
                        ),
                        error_code="PRICE_CHANGED",
                        errors={
                            "product_id": str(product_id),
                            "current_price": str(unit_price),
                        },
                    )

            subtotal += unit_price * quantity
            details.append(
                OrderDetail(
                    product_id=product_id,
                    flash_sale_item_id=flash_sale_item_id,
                    is_flash_sale=is_flash_sale,
                    quantity=quantity,
                    price=unit_price,
                )
            )

        if subtotal != request.expected_subtotal:
            raise AppException(
                status_code=409,
                message="Tổng tiền hàng hiện tại khác với snapshot checkout.",
                error_code="PRICE_CHANGED",
                errors={
                    "expected_subtotal": str(request.expected_subtotal),
                    "actual_subtotal": str(subtotal),
                },
            )

        return details, subtotal, has_flash_sale
