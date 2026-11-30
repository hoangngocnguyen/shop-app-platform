from decimal import Decimal
from uuid import UUID

from fastapi import status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from src.app.core.exceptions import CustomException
from src.app.modules.carts.model import Cart, CartItem
from src.app.modules.carts.schema import (
    AddToCartRequest,
    CartItemResponse,
    CartResponse,
    DeleteMultipleCartItemsRequest,
    SyncCartRequest,
    UpdateCartItemRequest,
)
from src.app.modules.flash_sales.pricing import resolve_effective_price
from src.app.modules.flash_sales.repository import FlashSaleRepository
from src.app.modules.products.model import Product


class CartService:
    @classmethod
    def _get_or_create_cart(cls, db: Session, user_id: UUID) -> Cart:
        # #1. Truy vấn giỏ hàng của user kèm theo các cart_items và product liên quan
        stmt = (
            select(Cart)
            .where(Cart.user_id == user_id)
            .options(selectinload(Cart.cart_items).selectinload(CartItem.product))
        )
        cart = db.scalar(stmt)

        # #2. Nếu giỏ hàng chưa tồn tại, khởi tạo mới và lưu vào DB
        if cart is None:
            cart = Cart(user_id=user_id)
            db.add(cart)
            db.flush()

        return cart

    @classmethod
    def _validate_and_get_product(
        cls,
        db: Session,
        product_id: int,
        requested_quantity: int,
    ) -> Product:
        # #1. Lấy thông tin sản phẩm từ database theo product_id
        product = db.get(Product, product_id)

        # #2. Kiểm tra xem sản phẩm có tồn tại hay không
        if product is None:
            raise CustomException(
                message="Sản phẩm không tồn tại",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        # #3. Kiểm tra xem sản phẩm đã hết hàng chưa
        if product.quantity <= 0:
            raise CustomException(
                message=f"Sản phẩm '{product.product_name}' hiện đã hết hàng, bạn vui lòng chọn sản phẩm khác nhé!",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        # #4. Kiểm tra xem số lượng yêu cầu có vượt quá tồn kho hiện tại không
        if product.quantity < requested_quantity:
            raise CustomException(
                message=(
                    f"Số lượng bạn chọn cho '{product.product_name}' vượt quá số lượng "
                    "hiện có trong kho. Vui lòng giảm số lượng nhé!"
                ),
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        return product

    @classmethod
    def _build_cart_item_response(
        cls, item: CartItem, flash_sale_item=None, user_purchased_count: int = 0
    ) -> CartItemResponse:
        # #1. Lấy thông tin cơ bản của sản phẩm và giá gốc
        product = item.product
        price = Decimal(str(product.price))

        # #2. Xác định giá bán và thông tin flash sale (nếu có) hoặc giá thường
        pricing = resolve_effective_price(
            product, flash_sale_item, user_purchased_count, item.quantity
        )
        if pricing.is_flash_sale_applied:
            effective_price = pricing.effective_price
            discount_percent = pricing.discount_percent
            is_fs = True
            fs_id = flash_sale_item.flash_sale_item_id
            fs_allow_cod = flash_sale_item.allow_cod
            fs_limit = flash_sale_item.limit_per_user
            fs_remaining = max(
                0, flash_sale_item.flash_quantity - flash_sale_item.flash_sold
            )
        else:
            effective_price = pricing.effective_price
            discount_percent = pricing.discount_percent
            is_fs = False
            fs_id = None
            fs_allow_cod = True
            fs_limit = None
            fs_remaining = None

        # #3. Tính đơn giá hiệu dụng và tổng tiền tạm tính cho item trong giỏ
        unit_price = Decimal(str(effective_price))
        subtotal = unit_price * item.quantity

        # #4. Khởi tạo và trả về đối tượng CartItemResponse
        return CartItemResponse(
            cart_item_id=item.cart_item_id,
            product_id=item.product_id,
            product_name=product.product_name,
            product_image=product.image_src,
            price=price,
            discount_percent=discount_percent,
            unit_price=unit_price,
            quantity=item.quantity,
            subtotal=subtotal,
            stock_quantity=product.quantity,
            is_flash_sale=is_fs,
            flash_sale_item_id=fs_id,
            flash_sale_allow_cod=fs_allow_cod,
            flash_sale_limit_per_user=fs_limit,
            flash_sale_remaining=fs_remaining,
            fallback_reason=pricing.fallback_reason,
        )

    @classmethod
    def _build_cart_response(
        cls, cart: Cart, db: Session | None = None
    ) -> CartResponse:
        items = []
        total_quantity = 0
        total_price = Decimal("0.00")

        # #1. Lấy map thông tin flash sale cho các sản phẩm trong giỏ hàng (nếu có db)
        fs_map = {}
        fs_repo = FlashSaleRepository(db) if db is not None else None
        if db is not None and cart.cart_items:
            product_ids = [ci.product_id for ci in cart.cart_items]
            fs_map = FlashSaleRepository(db).get_active_items_for_products(
                product_ids, include_sold_out=True
            )

        # #2. Duyệt qua từng sản phẩm trong giỏ hàng để xây dựng response chi tiết và tính tổng
        for item in cart.cart_items:
            cart_item_response = cls._build_cart_item_response(
                item,
                flash_sale_item=fs_map.get(item.product_id),
                user_purchased_count=(
                    fs_repo.get_user_purchased_count(
                        fs_map[item.product_id].flash_sale_item_id, cart.user_id
                    )
                    if fs_repo and item.product_id in fs_map
                    else 0
                ),
            )
            items.append(cart_item_response)

            total_quantity += item.quantity
            total_price += cart_item_response.subtotal

        # #3. Trả về CartResponse tổng hợp giỏ hàng
        return CartResponse(
            cart_id=cart.cart_id,
            items=items,
            total_quantity=total_quantity,
            total_price=total_price,
        )

    @classmethod
    def get_user_cart(cls, db: Session, user_id: UUID) -> CartResponse:
        # #1. Lấy hoặc tạo giỏ hàng cho user
        cart = cls._get_or_create_cart(db, user_id)

        # #2. Commit transaction để lưu thay đổi ban đầu (nếu có)
        try:
            db.commit()
        except Exception:
            db.rollback()
            raise

        # #3. Truy vấn lại giỏ hàng kèm theo các quan hệ sản phẩm
        stmt = (
            select(Cart)
            .where(Cart.cart_id == cart.cart_id)
            .options(selectinload(Cart.cart_items).selectinload(CartItem.product))
        )
        cart = db.scalar(stmt)
        if cart is None:
            cart = Cart(user_id=user_id)
            db.add(cart)
            db.flush()

        # #4. Xây dựng và trả về kết quả giỏ hàng hoàn chỉnh
        return cls._build_cart_response(cart, db=db)

    @classmethod
    def add_to_cart(
        cls,
        db: Session,
        user_id: UUID,
        payload: AddToCartRequest,
    ) -> CartResponse:
        try:
            # #1. Lấy hoặc tạo giỏ hàng của user
            cart = cls._get_or_create_cart(db, user_id)

            # #2. Kiểm tra xem sản phẩm đã có sẵn trong giỏ hàng chưa
            stmt = select(CartItem).where(
                CartItem.cart_id == cart.cart_id,
                CartItem.product_id == payload.product_id,
            )
            item = db.scalar(stmt)

            # #3. Tính toán số lượng mới sau khi cộng thêm
            new_quantity = (item.quantity if item else 0) + payload.quantity

            # #4. Kiểm tra tính hợp lệ và tồn kho của sản phẩm
            cls._validate_and_get_product(db, payload.product_id, new_quantity)

            # #5. Cập nhật số lượng nếu đã có item, hoặc thêm mới item vào giỏ hàng
            if item:
                item.quantity = new_quantity
            else:
                db.add(
                    CartItem(
                        cart_id=cart.cart_id,
                        product_id=payload.product_id,
                        quantity=payload.quantity,
                    )
                )

            # #6. Commit thay đổi vào database
            db.commit()
        except Exception:
            db.rollback()
            raise

        # #7. Trả về thông tin giỏ hàng sau khi cập nhật
        return cls.get_user_cart(db, user_id)

    @classmethod
    def update_cart_item(
        cls,
        db: Session,
        user_id: UUID,
        cart_item_id: int,
        payload: UpdateCartItemRequest,
    ) -> CartResponse:
        try:
            # #1. Lấy giỏ hàng và tìm kiếm cart item theo ID
            cart = cls._get_or_create_cart(db, user_id)
            item = db.get(CartItem, cart_item_id)

            # #2. Xác thực item có tồn tại và thuộc về giỏ hàng của user hay không
            if item is None or item.cart_id != cart.cart_id:
                raise CustomException(
                    message="Sản phẩm không có trong giỏ hàng",
                    status_code=status.HTTP_404_NOT_FOUND,
                )

            # #3. Kiểm tra tính hợp lệ và tồn kho với số lượng mới
            cls._validate_and_get_product(db, item.product_id, payload.quantity)

            # #4. Cập nhật số lượng và lưu thay đổi vào database
            item.quantity = payload.quantity
            db.commit()
        except Exception:
            db.rollback()
            raise

        # #5. Trả về thông tin giỏ hàng sau khi cập nhật
        return cls.get_user_cart(db, user_id)

    @classmethod
    def delete_cart_item(
        cls,
        db: Session,
        user_id: UUID,
        cart_item_id: int,
    ) -> CartResponse:
        try:
            # #1. Lấy giỏ hàng và tìm kiếm cart item cần xoá
            cart = cls._get_or_create_cart(db, user_id)
            item = db.get(CartItem, cart_item_id)

            # #2. Xác thực item có tồn tại và thuộc về giỏ hàng của user hay không
            if item is None or item.cart_id != cart.cart_id:
                raise CustomException(
                    message="Sản phẩm không có trong giỏ hàng",
                    status_code=status.HTTP_404_NOT_FOUND,
                )

            # #3. Xoá item và commit thay đổi vào database
            db.delete(item)
            db.commit()
        except Exception:
            db.rollback()
            raise

        # #4. Trả về thông tin giỏ hàng sau khi xoá
        return cls.get_user_cart(db, user_id)

    @classmethod
    def delete_multiple_cart_items(
        cls,
        db: Session,
        user_id: UUID,
        payload: DeleteMultipleCartItemsRequest,
    ) -> CartResponse:
        try:
            # #1. Lấy giỏ hàng của user và chuẩn bị tập hợp danh sách ID cần xoá
            cart = cls._get_or_create_cart(db, user_id)
            ids = set(payload.cart_item_ids)

            # #2. Truy vấn các item thực tế thuộc giỏ hàng khớp với danh sách ID
            stmt = select(CartItem.cart_item_id).where(
                CartItem.cart_id == cart.cart_id,
                CartItem.cart_item_id.in_(ids),
            )
            found_ids = set(db.scalars(stmt).all())

            # #3. Kiểm tra xem tất cả các ID yêu cầu xoá có hợp lệ và thuộc giỏ hàng không
            if found_ids != ids:
                raise CustomException(
                    message="Một hoặc nhiều sản phẩm không thuộc giỏ hàng",
                    status_code=status.HTTP_404_NOT_FOUND,
                )

            # #4. Thực hiện xoá hàng loạt các item và commit thay đổi
            db.execute(
                delete(CartItem).where(
                    CartItem.cart_id == cart.cart_id,
                    CartItem.cart_item_id.in_(ids),
                )
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        # #5. Trả về thông tin giỏ hàng sau khi xoá hàng loạt
        return cls.get_user_cart(db, user_id)

    @classmethod
    def sync_cart(
        cls,
        db: Session,
        user_id: UUID,
        payload: SyncCartRequest,
    ) -> CartResponse:
        try:
            # #1. Lấy giỏ hàng của user
            cart = cls._get_or_create_cart(db, user_id)

            # #2. Tổng hợp số lượng các sản phẩm từ payload đồng bộ
            quantities: dict[int, int] = {}
            for item in payload.items:
                quantities[item.product_id] = (
                    quantities.get(item.product_id, 0) + item.quantity
                )

            # #3. Kiểm tra tồn kho cho từng sản phẩm và lấy thông tin item hiện có trong giỏ
            existing_items = {}
            for product_id, quantity in quantities.items():
                stmt = select(CartItem).where(
                    CartItem.cart_id == cart.cart_id,
                    CartItem.product_id == product_id,
                )
                existing = db.scalar(stmt)
                existing_items[product_id] = existing

                total = (existing.quantity if existing else 0) + quantity
                cls._validate_and_get_product(db, product_id, total)

            # #4. Cập nhật số lượng item cũ hoặc thêm mới item vào giỏ hàng
            for product_id, quantity in quantities.items():
                existing = existing_items[product_id]

                if existing:
                    existing.quantity += quantity
                else:
                    db.add(
                        CartItem(
                            cart_id=cart.cart_id,
                            product_id=product_id,
                            quantity=quantity,
                        )
                    )

            # #5. Commit toàn bộ thay đổi vào database
            db.commit()
        except Exception:
            db.rollback()
            raise

        # #6. Trả về thông tin giỏ hàng sau khi đồng bộ
        return cls.get_user_cart(db, user_id)
