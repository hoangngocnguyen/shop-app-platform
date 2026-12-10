import math
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.app.modules.orders.enums.order_enums import OrderStatus
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.products.model import Product
from src.app.modules.reviews.model import Review
from src.app.modules.reviews.schema import (
    MyOrderItemReview,
    MyOrderItemReviewsResponse,
    MyOrderItemReviewState,
    ReviewResponse,
)


class MyOrderItemReviewService:
    """Service truy vấn danh sách sản phẩm đã mua (đơn COMPLETED) và trạng thái đánh giá của người dùng."""

    @staticmethod
    def list_items(
        db: Session,
        user_id: UUID,
        state: MyOrderItemReviewState,
        page: int,
        page_size: int,
    ) -> MyOrderItemReviewsResponse:
        # 1. Truy vấn gốc: Lấy các dòng sản phẩm thuộc đơn hàng COMPLETED của user hiện tại
        # Dùng outerjoin với Review để biết dòng nào đã đánh giá (có review) và dòng nào chưa (review is None)
        base = (
            select(OrderDetail, Order, Product, Review)
            .join(Order, Order.order_id == OrderDetail.order_id)
            .outerjoin(Review, Review.order_item_id == OrderDetail.order_detail_id)
            .outerjoin(Product, Product.product_id == OrderDetail.product_id)
            .where(
                Order.user_id == user_id,
                Order.status == OrderStatus.COMPLETED.value,
            )
        )

        # 2. Tính toán các số liệu thống kê hiển thị trên badge & header của mobile
        pending_clause = Review.review_id.is_(None)
        reviewed_clause = Review.review_id.is_not(None)

        # Số lượng sản phẩm đang chờ đánh giá
        pending_count = int(
            db.scalar(
                select(func.count()).select_from(base.where(pending_clause).subquery())
            )
            or 0
        )
        # Số lượng sản phẩm trong đơn COMPLETED đã được đánh giá
        reviewed_count = int(
            db.scalar(
                select(func.count()).select_from(base.where(reviewed_clause).subquery())
            )
            or 0
        )
        # Tổng số đánh giá từ trước đến nay của tài khoản (hiển thị trên header)
        my_review_count = int(
            db.scalar(
                select(func.count(Review.review_id)).where(Review.user_id == user_id)
            )
            or 0
        )

        # 3. Lọc danh sách theo tab người dùng đang chọn (PENDING hoặc REVIEWED) và phân trang
        is_pending = state == MyOrderItemReviewState.PENDING
        total = pending_count if is_pending else reviewed_count
        selected = base.where(pending_clause if is_pending else reviewed_clause)

        rows = db.execute(
            selected.order_by(
                Order.order_date.desc(), OrderDetail.order_detail_id.desc()
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()

        # 4. Chuyển đổi dữ liệu thô từ DB sang Pydantic Schema để trả về cho client
        items = [
            MyOrderItemReview(
                order_item_id=detail.order_detail_id,
                order_id=order.order_id,
                order_status=order.status,
                product_id=detail.product_id,
                product_name=(
                    product.product_name
                    if product
                    else f"Sản phẩm #{detail.product_id}"
                ),
                product_image=product.image_src if product else None,
                quantity=detail.quantity,
                unit_price=Decimal(str(detail.price)),
                review=ReviewResponse.model_validate(review) if review else None,
            )
            for detail, order, product, review in rows
        ]

        return MyOrderItemReviewsResponse(
            items=items,
            state=state,
            page=page,
            page_size=page_size,
            total_elements=total,
            total_pages=max(1, math.ceil(total / page_size)),
            pending_count=pending_count,
            reviewed_count=reviewed_count,
            my_review_count=my_review_count,
        )
