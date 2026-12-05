from __future__ import annotations

from decimal import Decimal
from uuid import UUID
from pydantic import HttpUrl
from src.app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from src.app.modules.flash_sales.model import FlashSaleItem
from src.app.modules.flash_sales.pricing import resolve_effective_price
from src.app.modules.flash_sales.repository import FlashSaleRepository
from src.app.modules.orders.enums.order_enums import CheckoutType
from src.app.modules.orders.schemas.checkout_schema import (
    CheckoutItemResponse,
    CheckoutPreviewRequest,
    CheckoutPreviewResponse,
)
from src.app.modules.products.model import Product

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from src.app.modules.orders.repositories.repository import OrderRepository


class CheckoutPreviewMixin:
    repository: OrderRepository

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def _determine_effective_price(self, product: Product) -> Decimal:
        """
        Xác định đơn giá hiện tại từ Database:
        Ưu tiên giá khuyến mãi (sale_price) nếu có và lớn hơn 0,
        ngược lại lấy giá niêm yết (price).
        """
        # #1. Kiểm tra nếu có giá sale hợp lệ (lớn hơn 0), trả về sale_price
        if product.sale_price is not None and product.sale_price > Decimal("0.00"):
            return Decimal(str(product.sale_price))

        # #2. Nếu không có sale_price, trả về giá niêm yết (price)
        return Decimal(str(product.price))

    def _build_checkout_item(
        self,
        product: Product,
        quantity: int,
        user_id: UUID | None = None,
        fs_item: FlashSaleItem | None = None,
    ) -> CheckoutItemResponse:
        """Chuyển đổi từ Model Product sang CheckoutItemResponse DTO (ưu tiên giá Flash Sale nếu hợp lệ)."""
        # #1. Khởi tạo các giá trị mặc định (không phải flash sale)
        is_flash_sale = False
        fs_item_id = None
        allow_cod = True
        bought = 0

        # #2. Kiểm tra điều kiện áp dụng Flash Sale nếu có thông tin flash sale item và user_id
        if fs_item is not None and user_id is not None:
            db = getattr(self.repository, "db", None)

            # #2.1. Lấy số lượng sản phẩm flash sale mà user đã mua trước đó
            bought = (
                FlashSaleRepository(db).get_user_purchased_count(
                    fs_item.flash_sale_item_id, user_id
                )
                if db is not None
                else 0
            )

            # #2.2. Tính số lượng tồn còn lại trong flash sale
        pricing = resolve_effective_price(product, fs_item, bought, quantity)
        effective_price = pricing.effective_price
        if pricing.is_flash_sale_applied and fs_item is not None:
            is_flash_sale = True
            fs_item_id = fs_item.flash_sale_item_id
            allow_cod = fs_item.allow_cod

        # #3. Tính tổng tiền cho item này
        total_price = effective_price * quantity

        # #4. Định dạng URL hình ảnh sản phẩm (nếu có)
        image_url = None
        if product.image_src and product.image_src.startswith(("http://", "https://")):
            image_url = HttpUrl(product.image_src)

        # #5. Trả về đối tượng CheckoutItemResponse DTO
        return CheckoutItemResponse(
            product_id=product.product_id,
            product_name=product.product_name,
            product_image=image_url,
            price=effective_price,
            quantity=quantity,
            total_price=total_price,
            is_flash_sale=is_flash_sale,
            flash_sale_item_id=fs_item_id,
            allow_cod=allow_cod,
            fallback_reason=pricing.fallback_reason,
        )

    def preview_checkout(
        self, user_id: UUID, request: CheckoutPreviewRequest
    ) -> CheckoutPreviewResponse:
        """
        Kiểm tra tính hợp lệ của sản phẩm, tồn kho và đơn giá hiện tại.
        Trả về Snapshot cho Client mà không lưu session vào DB hay Redis.
        """
        # #1. Khởi tạo danh sách checkout items và danh sách cart item IDs đã xác thực
        checkout_items: list[CheckoutItemResponse] = []
        verified_cart_item_ids: list[int] = []

        # #2. Xử lý trường hợp checkout loại BUY_NOW (mua ngay 1 sản phẩm cụ thể)
        if request.checkout_type == CheckoutType.BUY_NOW:
            item_req = request.buy_now_item
            if not item_req:
                raise BadRequestException(
                    "buy_now_item là bắt buộc khi checkout_type là 'BUY_NOW'"
                )

            product = self.repository.get_product_by_id(item_req.product_id)
            if not product:
                raise NotFoundException("Sản phẩm", item_req.product_id)

            if product.quantity < item_req.quantity:
                raise AppException(
                    status_code=409,
                    message=f"Sản phẩm '{product.product_name}' không còn đủ số lượng tồn kho tại thời điểm xác nhận (hiện còn {product.quantity}).",
                    error_code="INSUFFICIENT_STOCK",
                )

            db = getattr(self.repository, "db", None)
            fs_map = (
                FlashSaleRepository(db).get_active_items_for_products(
                    [item_req.product_id], include_sold_out=True
                )
                if db is not None
                else {}
            )
            checkout_items.append(
                self._build_checkout_item(
                    product,
                    item_req.quantity,
                    user_id=user_id,
                    fs_item=fs_map.get(item_req.product_id),
                )
            )

        # #3. Xử lý trường hợp checkout loại CART (thanh toán các sản phẩm trong giỏ hàng)
        elif request.checkout_type == CheckoutType.CART:
            cart_ids = request.cart_item_ids or []
            if not cart_ids:
                raise BadRequestException(
                    "cart_item_ids không được rỗng khi checkout_type là 'CART'"
                )

            cart_items = self.repository.get_cart_items_for_user(user_id, cart_ids)
            cart_item_lookup = {item.cart_item_id: item for item in cart_items}
            missing_ids = [
                item_id for item_id in cart_ids if item_id not in cart_item_lookup
            ]
            if missing_ids:
                raise NotFoundException("Sản phẩm trong giỏ hàng", missing_ids[0])

            verified_cart_item_ids = [
                item_id for item_id in cart_ids if item_id in cart_item_lookup
            ]

            db = getattr(self.repository, "db", None)
            fs_map = (
                FlashSaleRepository(db).get_active_items_for_products(
                    [ci.product_id for ci in cart_items], include_sold_out=True
                )
                if db is not None
                else {}
            )
            for cart_item in cart_items:
                product = cart_item.product
                if not product:
                    raise NotFoundException(
                        "Sản phẩm trong giỏ hàng", cart_item.product_id
                    )

                if product.quantity < cart_item.quantity:
                    raise AppException(
                        status_code=409,
                        message=(
                            f"Sản phẩm '{product.product_name}' không còn đủ số lượng tồn kho "
                            f"tại thời điểm xác nhận (hiện còn {product.quantity}, giỏ hàng đang cần {cart_item.quantity})."
                        ),
                        error_code="INSUFFICIENT_STOCK",
                    )

                checkout_items.append(
                    self._build_checkout_item(
                        product,
                        cart_item.quantity,
                        user_id=user_id,
                        fs_item=fs_map.get(cart_item.product_id),
                    )
                )

        # #4. Tính tổng tiền tạm tính (subtotal) và kiểm tra điều kiện cho phép thanh toán khi nhận hàng (COD)
        subtotal = sum((item.total_price for item in checkout_items), Decimal("0.00"))
        allow_cod = all(item.allow_cod for item in checkout_items)

        # #5. Trả về đối tượng CheckoutPreviewResponse hoàn chỉnh
        return CheckoutPreviewResponse(
            checkout_type=request.checkout_type,
            cart_item_ids=verified_cart_item_ids,
            items=checkout_items,
            subtotal=subtotal,
            allow_cod=allow_cod,
        )
