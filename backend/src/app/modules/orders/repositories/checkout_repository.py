from __future__ import annotations

from collections.abc import Sequence
from datetime import (
    UTC,
    datetime,
)
from typing import Any
from uuid import UUID
from sqlalchemy import (
    delete,
    select,
)
from sqlalchemy.orm import (
    Session,
    joinedload,
    selectinload,
)
from src.app.modules.carts.model import (
    Cart,
    CartItem,
)
from src.app.modules.orders.model import (
    Order,
    OrderDetail,
    OrderLog,
)
from src.app.modules.products.model import Product
from src.app.modules.shipping_addresses.model import ShippingAddress


class OrderCheckoutRepositoryMixin:
    db: Session

    def get_product_by_id(
        self, product_id: int, for_update: bool = False
    ) -> Product | None:
        """Lấy thông tin sản phẩm theo product_id."""
        stmt = select(Product).where(Product.product_id == product_id)
        if for_update:
            stmt = stmt.with_for_update()
        return self.db.scalar(stmt)

    def exists_by_id(self, order_id: str) -> bool:
        """Kiểm tra xem mã đơn hàng đã tồn tại trong cơ sở dữ liệu hay chưa."""
        stmt = select(Order.order_id).where(Order.order_id == order_id).limit(1)
        return self.db.scalar(stmt) is not None

    def get_products_by_ids(self, product_ids: Sequence[int]) -> list[Product]:
        """Lấy danh sách sản phẩm theo danh sách product_id."""
        if not product_ids:
            return []
        stmt = select(Product).where(Product.product_id.in_(product_ids))
        return list(self.db.scalars(stmt).all())

    def get_cart_items_for_user(
        self,
        user_id: UUID,
        cart_item_ids: Sequence[int],
        for_update: bool = False,
    ) -> list[CartItem]:
        """Lấy các mục giỏ hàng theo cart_item_id, nhưng chỉ từ giỏ hàng của user hiện tại."""
        if not cart_item_ids:
            return []
        unique_ids = list(
            dict.fromkeys(int(item_id) for item_id in cart_item_ids if item_id > 0)
        )
        if not unique_ids:
            return []

        stmt = (
            select(CartItem)
            .join(Cart, Cart.cart_id == CartItem.cart_id)
            .options(selectinload(CartItem.product))
            .where(Cart.user_id == user_id, CartItem.cart_item_id.in_(unique_ids))
        )
        if for_update:
            stmt = stmt.with_for_update(of=CartItem)
        return list(self.db.scalars(stmt).all())

    def delete_cart_items_for_user(
        self, user_id: UUID, cart_item_ids: Sequence[int]
    ) -> int:
        """Xóa các dòng cart đã chọn, chỉ khi chúng thuộc cart của user."""
        unique_ids = list(dict.fromkeys(int(item_id) for item_id in cart_item_ids))
        if not unique_ids:
            return 0

        stmt = delete(CartItem).where(
            CartItem.cart_item_id.in_(unique_ids),
            CartItem.cart_id.in_(select(Cart.cart_id).where(Cart.user_id == user_id)),
        )
        result = self.db.execute(stmt)
        return int(result.rowcount or 0)

    def get_shipping_address(
        self, address_id: int, user_id: UUID
    ) -> ShippingAddress | None:
        """
        Lấy địa chỉ giao hàng và kiểm tra quyền sở hữu của user.
        Load sẵn quan hệ province và ward để format địa chỉ đầy đủ.
        """
        stmt = (
            select(ShippingAddress)
            .options(
                joinedload(ShippingAddress.province),
                joinedload(ShippingAddress.ward),
            )
            .where(
                ShippingAddress.id == address_id,
                ShippingAddress.user_id == user_id,
            )
        )
        return self.db.scalar(stmt)

    def create_order(
        self,
        order: Order,
        items: list[OrderDetail],
        log_description: str = "Đơn hàng đã được tạo thành công",
        log_extra_data: dict[str, Any] | None = None,
    ) -> Order:
        """
        Tạo đơn hàng mới, danh sách chi tiết đơn hàng và bản ghi log ban đầu
        trong cùng một transaction.
        """
        self.db.add(order)
        self.db.flush()  # Đảm bảo order_id đã có hiệu lực

        for item in items:
            item.order_id = order.order_id
            self.db.add(item)

        initial_log = OrderLog(
            order_id=order.order_id,
            status=order.status,
            description=log_description,
            user_id=order.user_id,
            extra_data=log_extra_data,
            log_date=datetime.now(UTC),
        )
        self.db.add(initial_log)

        return order

    def add_order_log(
        self,
        order_id: str,
        status: str,
        description: str,
        user_id: UUID | None = None,
        extra_data: dict[str, Any] | None = None,
    ) -> OrderLog:
        """Ghi thêm một bản ghi vào lịch sử trạng thái đơn hàng (order_logs)."""
        log_entry = OrderLog(
            order_id=order_id,
            status=status,
            description=description,
            user_id=user_id,
            extra_data=extra_data,
            log_date=datetime.now(UTC),
        )
        self.db.add(log_entry)
        return log_entry
