import math
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any, cast
from uuid import UUID

from sqlalchemy import CursorResult, case, delete, desc, func, or_, select, update
from sqlalchemy.orm import Session, joinedload, selectinload

from src.app.modules.carts.model import Cart, CartItem
from src.app.modules.orders.model import Order, OrderDetail, OrderLog
from src.app.modules.products.model import Product
from src.app.modules.reviews.model import Review
from src.app.modules.shipping_addresses.model import ShippingAddress


class OrderRepository:
    """Repository quản lý tương tác CSDL cho Orders và Checkout theo chuẩn SQLAlchemy 2.0."""

    def __init__(self, db: Session) -> None:
        self.db = db

    # ==========================================================================
    # 1. TRANSACTION CONTROLS
    # ==========================================================================

    def begin(self) -> None:
        if not self.db.in_transaction():
            self.db.begin()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()

    # ==========================================================================
    # 2. PRODUCT & ADDRESS QUERIES (CHECKOUT SUPPORT)
    # ==========================================================================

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

    # ==========================================================================
    # 3. ORDER CREATION & LOGGING
    # ==========================================================================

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

    # ==========================================================================
    # 4. ORDER QUERIES
    # ==========================================================================

    def get_order_by_id(
        self,
        order_id: str,
        user_id: UUID | None = None,
        for_update: bool = False,
    ) -> Order | None:
        """
        Lấy thông tin chi tiết một đơn hàng kèm theo order_details, sản phẩm
        và order_logs (sắp xếp tăng dần theo thời gian log).
        """
        stmt = (
            select(Order)
            .options(
                selectinload(Order.order_details).joinedload(OrderDetail.product),
                selectinload(Order.order_logs),
            )
            .where(Order.order_id == order_id)
        )
        if user_id is not None:
            stmt = stmt.where(Order.user_id == user_id)

        if for_update:
            stmt = stmt.with_for_update()

        return self.db.scalar(stmt)

    def get_user_orders_paginated(
        self,
        user_id: UUID,
        status: str | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 10,
    ) -> tuple[list[Order], int, int]:
        """
        Lấy danh sách đơn hàng có phân trang, hỗ trợ lọc theo trạng thái
        và tìm kiếm theo mã đơn hàng hoặc tên sản phẩm liên kết.

        Returns:
            Tuple[List[Order], total_items, total_pages]
        """
        base_query = (
            select(Order)
            .options(selectinload(Order.order_details).joinedload(OrderDetail.product))
            .where(Order.user_id == user_id)
        )

        if status:
            base_query = base_query.where(Order.status == status)

        if search and search.strip():
            search_pattern = f"%{search.strip()}%"
            # Tìm kiếm theo mã đơn hàng hoặc tên sản phẩm bên trong chi tiết đơn
            base_query = base_query.where(
                or_(
                    Order.order_id.ilike(search_pattern),
                    Order.order_details.any(
                        OrderDetail.product.has(
                            Product.product_name.ilike(search_pattern)
                        )
                    ),
                )
            )

        # Tính tổng số bản ghi (dùng func.count() để tránh sinh Cartesian product với bảng Order)
        count_stmt = select(func.count()).select_from(
            base_query.order_by(None).subquery()
        )
        total_items: int = self.db.scalar(count_stmt) or 0

        total_pages = math.ceil(total_items / page_size) if total_items > 0 else 1
        offset = (page - 1) * page_size

        # Sắp xếp theo ngày đặt mới nhất
        paged_stmt = (
            base_query.order_by(desc(Order.order_date)).offset(offset).limit(page_size)
        )
        orders = list(self.db.scalars(paged_stmt).all())

        return orders, total_items, total_pages

    def get_admin_orders_paginated(
        self,
        status: str | None = None,
        payment_method: str | None = None,
        payment_status: str | None = None,
        search: str | None = None,
        sort_by: str = "order_date_desc",
        page: int = 1,
        page_size: int = 10,
    ) -> tuple[list[Order], int, int]:
        """
        Lấy danh sách tất cả đơn hàng cho Admin, hỗ trợ lọc đa tiêu chí
        (trạng thái đơn, PTTT, trạng thái TT) và tìm kiếm (mã đơn, tên/sđt người nhận, tên sản phẩm).
        """
        base_query = select(Order).options(
            selectinload(Order.order_details).joinedload(OrderDetail.product),
            joinedload(Order.user),
        )

        if status and status.upper() != "ALL":
            base_query = base_query.where(Order.status == status.upper())

        if payment_method:
            base_query = base_query.where(
                Order.payment_method == payment_method.upper()
            )

        if payment_status:
            base_query = base_query.where(
                Order.payment_status == payment_status.upper()
            )

        if search and search.strip():
            search_pattern = f"%{search.strip()}%"
            base_query = base_query.where(
                or_(
                    Order.order_id.ilike(search_pattern),
                    Order.shipping_recipient_name.ilike(search_pattern),
                    Order.shipping_phone.ilike(search_pattern),
                    Order.order_details.any(
                        OrderDetail.product.has(
                            Product.product_name.ilike(search_pattern)
                        )
                    ),
                )
            )

        # Đếm tổng số lượng bản ghi
        count_stmt = select(func.count()).select_from(
            base_query.order_by(None).subquery()
        )
        total_items: int = self.db.scalar(count_stmt) or 0
        total_pages = math.ceil(total_items / page_size) if total_items > 0 else 1
        offset = (page - 1) * page_size

        # Sắp xếp
        if sort_by == "order_date_asc":
            order_col = Order.order_date.asc()
        elif sort_by == "total_desc":
            order_col = Order.total.desc()
        elif sort_by == "total_asc":
            order_col = Order.total.asc()
        else:
            order_col = Order.order_date.desc()

        paged_stmt = base_query.order_by(order_col).offset(offset).limit(page_size)
        orders = list(self.db.scalars(paged_stmt).all())

        return orders, total_items, total_pages

    def count_orders_by_statuses(self) -> dict[str, int]:
        """Đếm số lượng đơn hàng theo từng trạng thái phục vụ hiển thị Tab Admin."""
        stmt = select(Order.status, func.count(Order.order_id)).group_by(Order.status)
        rows = self.db.execute(stmt).all()
        return {str(row[0]): int(row[1]) for row in rows}

    def count_orders_by_statuses_for_user(self, user_id: UUID) -> dict[str, int]:
        """Đếm đơn hàng theo trạng thái của một người dùng."""
        stmt = (
            select(Order.status, func.count(Order.order_id))
            .where(Order.user_id == user_id)
            .group_by(Order.status)
        )
        rows = self.db.execute(stmt).all()
        return {str(row[0]): int(row[1]) for row in rows}

    def count_unreviewed_items_by_order(
        self, order_ids: Sequence[str]
    ) -> dict[str, int]:
        if not order_ids:
            return {}
        stmt = (
            select(OrderDetail.order_id, func.count(OrderDetail.order_detail_id))
            .join(Order, Order.order_id == OrderDetail.order_id)
            .outerjoin(Review, Review.order_item_id == OrderDetail.order_detail_id)
            .where(
                OrderDetail.order_id.in_(order_ids),
                Order.status == "COMPLETED",
                Review.review_id.is_(None),
            )
            .group_by(OrderDetail.order_id)
        )
        return {
            str(order_id): int(count) for order_id, count in self.db.execute(stmt).all()
        }

    def get_admin_order_by_id(
        self,
        order_id: str,
        for_update: bool = False,
    ) -> Order | None:
        """Lấy chi tiết đơn hàng cho Admin kèm đầy đủ user, items, logs."""
        stmt = (
            select(Order)
            .options(
                selectinload(Order.order_details).joinedload(OrderDetail.product),
                selectinload(Order.order_logs),
                joinedload(Order.user),
            )
            .where(Order.order_id == order_id)
        )
        if for_update:
            stmt = stmt.with_for_update()
        return self.db.scalar(stmt)

    def get_orders_by_ids(
        self,
        order_ids: Sequence[str],
        for_update: bool = False,
    ) -> list[Order]:
        """Lấy danh sách đơn hàng theo danh sách mã đơn cho Admin."""
        if not order_ids:
            return []
        stmt = (
            select(Order)
            .options(
                selectinload(Order.order_details),
                selectinload(Order.order_logs),
            )
            .where(Order.order_id.in_(order_ids))
        )
        if for_update:
            stmt = stmt.with_for_update()
        return list(self.db.scalars(stmt).all())

    # ==========================================================================
    # 5. ORDER STATUS TRANSITIONS & INVENTORY MANAGEMENT
    # ==========================================================================

    def update_order_status(
        self,
        order: Order,
        new_status: str,
        description: str,
        completed_date: datetime | None = None,
    ) -> Order:
        """Cập nhật trạng thái đơn hàng thông thường và ghi nhật ký log."""
        order.status = new_status
        order.updated_at = datetime.now(UTC)
        if completed_date:
            order.delivered_at = completed_date

        self.add_order_log(
            order_id=order.order_id,
            status=new_status,
            description=description,
            user_id=order.user_id,
        )
        self.db.commit()
        self.db.refresh(order)
        return order

    def cancel_order_record(
        self,
        order: Order,
        cancel_reason: str,
        cancelled_by_type: str,
        cancelled_by_id: UUID | None,
        cancelled_at: datetime,
        log_description: str,
    ) -> Order:
        """
        Cập nhật đơn hàng sang trạng thái CANCELLED, lưu đầy đủ thông tin:
        - cancel_reason: Lý do hủy
        - cancelled_by_type: Loại đối tượng hủy (CUSTOMER, SHOP_OWNER, SYSTEM, ADMIN)
        - cancelled_by_id: ID người thực hiện hủy (có thể None nếu SYSTEM)
        - cancelled_at: Thời điểm hủy (UTC)
        Và tự động ghi log vào order_logs.
        """
        order.status = "CANCELLED"
        order.cancel_reason = cancel_reason
        order.cancelled_by_type = cancelled_by_type
        order.cancelled_by_id = cancelled_by_id
        order.cancelled_at = cancelled_at
        order.updated_at = cancelled_at

        self.add_order_log(
            order_id=order.order_id,
            status="CANCELLED",
            description=log_description,
            user_id=cancelled_by_id,
        )
        self.db.commit()
        self.db.refresh(order)
        return order

    def deduct_inventory(self, product_id: int, quantity: int) -> bool:
        """Trừ tồn kho nguyên tử và tăng số lượng đã bán."""
        stmt = (
            update(Product)
            .where(
                Product.product_id == product_id,
                Product.quantity >= quantity,
            )
            .values(
                quantity=Product.quantity - quantity,
                sold=Product.sold + quantity,
            )
        )
        result = cast(CursorResult, self.db.execute(stmt))
        return result.rowcount == 1

    def restore_inventory(self, order: Order) -> None:
        """Hoàn trả tồn kho, số lượng bán và suất Flash Sale (nếu có) khi đơn hàng bị hủy."""
        from src.app.core.redis import FlashSaleRedisService
        from src.app.modules.flash_sales.repository import FlashSaleRepository

        fs_repo = FlashSaleRepository(self.db)
        decrement_user = order.cancelled_by_type in ("ADMIN", "SHOP_OWNER")

        for item in order.order_details:
            stmt = (
                update(Product)
                .where(Product.product_id == item.product_id)
                .values(
                    quantity=Product.quantity + item.quantity,
                    sold=case(
                        (Product.sold >= item.quantity, Product.sold - item.quantity),
                        else_=0,
                    ),
                )
            )
            self.db.execute(stmt)

            if item.flash_sale_item_id:
                fs_repo.restore_flash_sold(item.flash_sale_item_id, item.quantity)
                FlashSaleRedisService.release_item(
                    flash_sale_item_id=item.flash_sale_item_id,
                    user_id=str(order.user_id),
                    quantity=item.quantity,
                    decrement_user_count=decrement_user,
                )
