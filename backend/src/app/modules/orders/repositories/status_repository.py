from __future__ import annotations

from datetime import (
    UTC,
    datetime,
)
from uuid import UUID

from sqlalchemy.orm import Session

from src.app.modules.orders.model import Order


class OrderStatusRepositoryMixin:
    db: Session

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

    def deduct_inventory(self, product_id: int, quantity: int) -> None:
        """Trừ tồn kho và tăng số lượng đã bán khi đặt hàng thành công."""
        product = self.get_product_by_id(product_id)
        if product:
            product.quantity -= quantity
            product.sold += quantity

    def restore_inventory(self, order: Order) -> None:
        """Hoàn trả tồn kho, số lượng bán và suất Flash Sale (nếu có) khi đơn hàng bị hủy."""
        from src.app.core.redis import FlashSaleRedisService
        from src.app.modules.flash_sales.repository import FlashSaleRepository

        fs_repo = FlashSaleRepository(self.db)
        decrement_user = order.cancelled_by_type in ("ADMIN", "SHOP_OWNER")

        for item in order.order_details:
            product = self.get_product_by_id(item.product_id)
            if product:
                product.quantity += item.quantity
                product.sold = max(0, product.sold - item.quantity)
            if item.flash_sale_item_id:
                fs_repo.restore_flash_sold(item.flash_sale_item_id, item.quantity)
                FlashSaleRedisService.release_item(
                    flash_sale_item_id=item.flash_sale_item_id,
                    user_id=str(order.user_id),
                    quantity=item.quantity,
                    decrement_user_count=decrement_user,
                )
