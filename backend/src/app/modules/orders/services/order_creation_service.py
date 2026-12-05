import random
import string
from datetime import (
    UTC,
    datetime,
    timedelta,
)
from decimal import Decimal
from uuid import UUID
from zoneinfo import ZoneInfo
from src.app.core.config import settings
from src.app.core.exceptions import AppException
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.orders.enums.order_enums import (
    CheckoutType,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.orders.schemas.order_requests import CreateOrderRequest
from src.app.modules.orders.schemas.order_responses import OrderCreateResponse
from src.app.modules.orders.services.order_creation_validation_service import OrderRequestValidationMixin
from src.app.modules.orders.services.order_item_pricing_service import OrderItemPricingMixin
from src.app.modules.products.model import Product
from src.app.modules.shipping_addresses.model import ShippingAddress


class OrderCreationMixin(OrderRequestValidationMixin, OrderItemPricingMixin):
    def _generate_order_id(self) -> str:
        vietnam_tz = ZoneInfo("Asia/Ho_Chi_Minh")
        alphabet = string.ascii_uppercase + string.digits
        while True:
            timestamp = datetime.now(vietnam_tz).strftime("%y%m%d%H%M%S")
            suffix = "".join(random.choice(alphabet) for _ in range(6))
            order_id = f"OD{timestamp}{suffix}"
            if not self.repository.exists_by_id(order_id):
                return order_id

    @staticmethod
    def _determine_effective_price(product: Product) -> Decimal:
        if product.sale_price is not None and product.sale_price > Decimal("0.00"):
            return Decimal(str(product.sale_price))
        return Decimal(str(product.price))

    def create_order(
        self,
        user_id: UUID,
        request: CreateOrderRequest,
        shipping_fee: Decimal = Decimal("30000.00"),
    ) -> OrderCreateResponse:
        self.repository.begin()
        reserved_redis: list[tuple[int, int]] = []
        try:
            address, requested = self._validate_order_request(user_id, request)
            details, subtotal, has_flash_sale = self._prepare_order_details(
                user_id,
                request,
                requested,
                reserved_redis,
            )
            response = self._persist_order(
                user_id=user_id,
                request=request,
                address=address,
                requested=requested,
                details=details,
                subtotal=subtotal,
                has_flash_sale=has_flash_sale,
                shipping_fee=shipping_fee,
            )
            self.repository.commit()
            return response
        except Exception:
            self.repository.rollback()
            for flash_sale_item_id, quantity in reserved_redis:
                FlashSaleRedisService.release_item(
                    flash_sale_item_id=flash_sale_item_id,
                    user_id=str(user_id),
                    quantity=quantity,
                    decrement_user_count=True,
                )
            raise

    def _persist_order(
        self,
        user_id: UUID,
        request: CreateOrderRequest,
        address: ShippingAddress,
        requested: dict[int, tuple[int, Decimal]],
        details: list[OrderDetail],
        subtotal: Decimal,
        has_flash_sale: bool,
        shipping_fee: Decimal,
    ) -> OrderCreateResponse:
        for product_id, (quantity, _) in requested.items():
            self.repository.deduct_inventory(product_id=product_id, quantity=quantity)

        now = datetime.now(UTC)
        payment_expires_at = (
            now + timedelta(minutes=settings.FLASH_SALE_PAYMENT_TIMEOUT_MINUTES)
            if has_flash_sale and request.payment_method != PaymentMethod.COD
            else None
        )
        initial_status = (
            OrderStatus.PROCESSING
            if request.payment_method == PaymentMethod.COD
            else OrderStatus.PENDING
        )
        order = Order(
            order_id=self._generate_order_id(),
            user_id=user_id,
            order_date=now,
            status=initial_status.value,
            total=subtotal + shipping_fee,
            address_id=address.id,
            shipping_recipient_name=address.recipient_name,
            shipping_phone=address.phone,
            shipping_province_code=address.province_code,
            shipping_province_name=address.province_name or "",
            shipping_ward_code=address.ward_code,
            shipping_ward_name=address.ward_name or "",
            shipping_address_line=address.address_line,
            payment_method=request.payment_method.value,
            payment_status=PaymentStatus.PENDING.value,
            payment_date=None,
            payment_expires_at=payment_expires_at,
            delivered_at=None,
            return_period_day=7,
            note=request.note,
            cancel_reason=None,
            cancelled_by_type=None,
            cancelled_by_id=None,
            cancelled_at=None,
        )
        initial_note = (
            "Đơn hàng đã được tạo và sẵn sàng để shipper nhận"
            if initial_status == OrderStatus.PROCESSING
            else "Đơn hàng đã được tạo thành công"
        )
        if request.note:
            initial_note += f" (Ghi chú: {request.note})"

        created_order = self.repository.create_order(
            order=order,
            items=details,
            log_description=initial_note,
        )
        if request.checkout_type == CheckoutType.CART:
            cart_item_ids = request.cart_item_ids or []
            deleted_count = self.repository.delete_cart_items_for_user(
                user_id=user_id,
                cart_item_ids=cart_item_ids,
            )
            if deleted_count != len(cart_item_ids):
                raise AppException(
                    status_code=409,
                    message="Giỏ hàng đã thay đổi trong lúc tạo đơn. Vui lòng thử lại.",
                    error_code="CART_CHANGED",
                )

        return OrderCreateResponse(
            order_id=created_order.order_id,
            payment_method=created_order.payment_method,
            total=Decimal(str(created_order.total)),
            status=OrderStatus(created_order.status),
        )
