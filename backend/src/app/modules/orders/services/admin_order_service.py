from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from src.app.core.exceptions import AppException, NotFoundException
from src.app.core.pagination import PaginatedResponse
from src.app.modules.orders.enums.order_enums import (
    CANCEL_REASON_TEXT,
    ORDER_STATUS_LABELS,
    AdminCancelReason,
    CancelledByType,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.repositories.repository import OrderRepository
from src.app.modules.orders.schemas.checkout_schema import CheckoutItemResponse
from src.app.modules.orders.schemas.order_requests import AdminCancelOrderRequest, ReassignOrderRequest
from src.app.modules.orders.schemas.order_responses import (
    AdminOrderSummaryResponse,
    BulkOrderActionResponse,
    BulkOrderActionResultItem,
    OrderActionResponse,
    OrderDetailResponse,
    OrderItemSummaryResponse,
    OrderLogResponse,
    OrderStatusCountDTO,
    UnassignedAreaAlertResponse,
    UnassignedAreaItemDTO,
)
from src.app.modules.users.model import User


def _safe_order_status(val: Any) -> OrderStatus:
    if isinstance(val, OrderStatus):
        return val
    try:
        return OrderStatus(str(val))
    except (ValueError, TypeError):
        return OrderStatus.PENDING


def _safe_payment_method(val: Any) -> PaymentMethod:
    if isinstance(val, PaymentMethod):
        return val
    try:
        return PaymentMethod(str(val))
    except (ValueError, TypeError):
        return PaymentMethod.COD


def _safe_payment_status(val: Any) -> PaymentStatus:
    if isinstance(val, PaymentStatus):
        return val
    try:
        return PaymentStatus(str(val))
    except (ValueError, TypeError):
        if str(val).upper() in ("CANCELLED", "CANCELED"):
            return PaymentStatus.FAILED
        return PaymentStatus.PENDING


class AdminOrderService:
    """Service xử lý nghiệp vụ quản trị đơn hàng cho Admin / Staff."""

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def reassign_order(
        self,
        admin_id: UUID,
        order_id: str,
        request: ReassignOrderRequest,
    ) -> OrderActionResponse:
        order = self.repository.get_admin_order_by_id(order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)
        if order.status not in {OrderStatus.PROCESSING.value, OrderStatus.SHIPPING.value}:
            raise AppException(
                status_code=409,
                message="Chỉ có thể gán/chuyển/gỡ shipper khi đơn ở PROCESSING hoặc SHIPPING.",
                error_code="INVALID_ORDER_STATE",
            )

        target = (
            self.repository.db.get(User, request.shipper_id)
            if request.shipper_id is not None
            else None
        )
        if request.shipper_id is not None and (
            not target or not target.role or target.role.code.upper() != "SHIPPER"
        ):
            raise AppException(
                status_code=400,
                message="Tài khoản nhận đơn không phải Shipper.",
                error_code="INVALID_SHIPPER",
            )
        if target is not None and target.is_blocked:
            raise AppException(
                status_code=400,
                message="Shipper nhận đơn đang bị khóa.",
                error_code="SHIPPER_BLOCKED",
            )

        old_shipper_id = order.shipper_id
        order.shipper_id = target.user_id if target is not None else None
        if target is None:
            order.status = OrderStatus.PROCESSING.value
            order.shipping_at = None
        order.updated_at = datetime.now(UTC)
        clean_reason = request.reason.strip()
        self.repository.add_order_log(
            order_id=order.order_id,
            status=OrderStatus.SHIPPING.value,
            description=(
                f"Admin gỡ shipper khỏi đơn: {clean_reason}"
                if target is None
                else f"Admin gán/chuyển đơn cho shipper: {clean_reason}"
            ),
            user_id=admin_id,
            extra_data={
                "action": "REASSIGN_SHIPPER",
                "from_shipper_id": str(old_shipper_id) if old_shipper_id else None,
                "to_shipper_id": str(target.user_id) if target is not None else None,
                "reason": clean_reason,
            },
        )
        self.repository.commit()
        return OrderActionResponse(
            order_id=order.order_id,
            status=OrderStatus.SHIPPING,
            message="Đã chuyển đơn cho shipper khác.",
        )

    # ==========================================================================
    # 1. QUERIES (DANH SÁCH & CHI TIẾT & THỐNG KÊ TAB)
    # ==========================================================================

    def get_unassigned_area_alerts(self) -> UnassignedAreaAlertResponse:
        """Lấy cảnh báo các đơn PROCESSING chờ giao ở khu vực chưa có shipper phụ trách."""
        total_orders, areas = self.repository.get_unassigned_area_summary()
        return UnassignedAreaAlertResponse(
            total_orders=total_orders,
            areas=[UnassignedAreaItemDTO(**area) for area in areas],
        )

    def get_admin_orders(
        self,
        order_status: OrderStatus | None = None,
        payment_method: PaymentMethod | None = None,
        payment_status: PaymentStatus | None = None,
        search: str | None = None,
        sort_by: str = "order_date_desc",
        page: int = 1,
        page_size: int = 10,
        unassigned_area: bool = False,
        shipper_id: UUID | None = None,
        province_code: str | None = None,
        ward_code: str | None = None,
    ) -> PaginatedResponse[AdminOrderSummaryResponse]:
        """
        Lấy danh sách tất cả đơn hàng cho Admin (hỗ trợ phân trang, lọc và tìm kiếm đa năng).
        # Bước 1: Query CSDL qua repository với các tiêu chí lọc
        # Bước 2: Format dữ liệu đầu ra sang AdminOrderSummaryResponse
        # Bước 3: Đóng gói PaginatedResponse chuẩn hóa
        """
        status_filter = order_status.value if order_status else None
        method_filter = payment_method.value if payment_method else None
        payment_status_filter = payment_status.value if payment_status else None

        orders, total_items, total_pages = self.repository.get_admin_orders_paginated(
            status=status_filter,
            payment_method=method_filter,
            payment_status=payment_status_filter,
            search=search,
            sort_by=sort_by,
            page=page,
            page_size=page_size,
            unassigned_area=unassigned_area,
            shipper_id=shipper_id,
            province_code=province_code,
            ward_code=ward_code,
        )

        pending_dispatch_pairs = [
            (o.shipping_province_code, o.shipping_ward_code)
            for o in orders
            if o.status == OrderStatus.PROCESSING.value
            and o.shipper_id is None
            and (
                o.payment_method == PaymentMethod.COD.value
                or o.payment_status == PaymentStatus.PAID.value
            )
        ]
        covered_pairs = (
            self.repository.get_covered_area_pairs(pending_dispatch_pairs)
            if pending_dispatch_pairs
            else set()
        )

        items_response: list[AdminOrderSummaryResponse] = []
        for order in orders:
            item_summaries: list[OrderItemSummaryResponse] = []
            for detail in order.order_details:
                prod = detail.product
                item_summaries.append(
                    OrderItemSummaryResponse(
                        order_detail_id=detail.order_detail_id,
                        product_id=detail.product_id,
                        product_name=prod.product_name if prod else f"Sản phẩm #{detail.product_id}",
                        product_image=prod.image_src if prod and prod.image_src else None,
                        original_price=prod.price if prod else None,
                        price=detail.price,
                        quantity=detail.quantity,
                        total_price=detail.price * detail.quantity,
                    )
                )

            customer_name = None
            customer_email = None
            shipper_name = None
            shipper_id = order.shipper_id
            if order.shipper_id:
                shipper = self.repository.db.get(User, order.shipper_id)
                shipper_name = shipper.name if shipper else None
            if order.user:
                customer_name = order.user.name or order.user.username
                customer_email = order.user.email

            needs_area_check = (
                order.status == OrderStatus.PROCESSING.value
                and order.shipper_id is None
                and (
                    order.payment_method == PaymentMethod.COD.value
                    or order.payment_status == PaymentStatus.PAID.value
                )
            )
            has_assigned_shipper = (
                (order.shipping_province_code, order.shipping_ward_code) in covered_pairs
                if needs_area_check
                else True
            )

            items_response.append(
                AdminOrderSummaryResponse(
                    order_id=order.order_id,
                    user_id=order.user_id,
                    customer_name=customer_name,
                    customer_email=customer_email,
                    shipping_recipient_name=order.shipping_recipient_name,
                    shipping_phone=order.shipping_phone,
                    shipping_province_code=order.shipping_province_code,
                    shipping_province_name=order.shipping_province_name,
                    shipping_ward_code=order.shipping_ward_code,
                    shipping_ward_name=order.shipping_ward_name,
                    has_assigned_shipper=has_assigned_shipper,
                    status=_safe_order_status(order.status),
                    payment_method=_safe_payment_method(order.payment_method),
                    payment_status=_safe_payment_status(order.payment_status),
                    payment_date=order.payment_date,
                    total=order.total,
                    total_amount=order.total,
                    total_items=sum(detail.quantity for detail in order.order_details) or 1,
                    order_date=order.order_date,
                    created_at=order.order_date,
                    delivered_at=order.delivered_at,
                    shipper_id=shipper_id,
                    shipper_name=shipper_name,
                    shipping_at=order.shipping_at,
                    cancel_reason=order.cancel_reason,
                    cancelled_by_type=order.cancelled_by_type,
                    items=item_summaries,
                )
            )

        return PaginatedResponse[AdminOrderSummaryResponse](
            items=items_response,
            total=total_items,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_order_status_statistics(self) -> list[OrderStatusCountDTO]:
        """
        Thống kê số lượng đơn hàng theo từng trạng thái phục vụ hiển thị badge trên Tab Admin.
        # Bước 1: Đếm số lượng theo trạng thái từ repository
        # Bước 2: Tạo thống kê cho tất cả các trạng thái và tổng số đơn (ALL)
        """
        counts = self.repository.count_orders_by_statuses()
        total_all = sum(counts.values())

        stats: list[OrderStatusCountDTO] = [
            OrderStatusCountDTO(
                status="ALL",
                label="Tất cả đơn hàng",
                label_vi="Tất cả đơn hàng",
                count=total_all,
            )
        ]

        for s in OrderStatus:
            stats.append(
                OrderStatusCountDTO(
                    status=s.value,
                    label=ORDER_STATUS_LABELS.get(s.value, s.value),
                    label_vi=ORDER_STATUS_LABELS.get(s.value, s.value),
                    count=counts.get(s.value, 0),
                )
            )

        return stats

    def get_admin_order_detail(self, order_id: str) -> OrderDetailResponse:
        """
        Lấy thông tin chi tiết một đơn hàng bất kỳ cho Admin.
        # Bước 1: Lấy đơn hàng từ CSDL kèm items, logs, user
        # Bước 2: Kiểm tra tồn tại
        # Bước 3: Format sang OrderDetailResponse
        """
        order = self.repository.get_admin_order_by_id(order_id=order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        checkout_items: list[CheckoutItemResponse] = []
        for detail in order.order_details:
            prod = detail.product
            checkout_items.append(
                CheckoutItemResponse(
                    product_id=detail.product_id,
                    product_name=prod.product_name if prod else f"Sản phẩm #{detail.product_id}",
                    product_image=prod.image_src if prod and prod.image_src else None,
                    price=detail.price,
                    quantity=detail.quantity,
                    total_price=detail.price * detail.quantity,
                )
            )

        order_logs_response: list[OrderLogResponse] = [
            OrderLogResponse(
                status=log.status,
                note=log.description,
                timestamp=log.log_date,
            )
            for log in order.order_logs
        ]

        subtotal = sum((item.total_price for item in checkout_items), Decimal("0.00"))

        return OrderDetailResponse(
            order_id=order.order_id,
            user_id=order.user_id,
            payment_method=_safe_payment_method(order.payment_method),
            payment_status=_safe_payment_status(order.payment_status),
            status=_safe_order_status(order.status),
            address_id=order.address_id,
            shipping_recipient_name=order.shipping_recipient_name,
            shipping_phone=order.shipping_phone,
            shipping_province_name=order.shipping_province_name,
            shipping_ward_name=order.shipping_ward_name,
            shipping_address_line=order.shipping_address_line,
            note=order.note,
            order_details=checkout_items,
            order_logs=order_logs_response,
            subtotal=subtotal,
            shipping_fee=Decimal("0.00"),
            total_amount=order.total,
            created_at=order.order_date,
            estimated_delivery_date=order.estimated_delivery_date,
            delivered_at=order.delivered_at,
            cancel_reason=order.cancel_reason,
            cancelled_by_type=order.cancelled_by_type,
            cancelled_by_id=order.cancelled_by_id,
            cancelled_at=order.cancelled_at,
        )

    # ==========================================================================
    # 2. STATUS TRANSITIONS (CONFIRM, SHIPPING, DELIVERED, CANCEL)
    # ==========================================================================

    def confirm_orders(
        self,
        admin_id: UUID,
        order_ids: list[str],
        note: str | None = None,
    ) -> BulkOrderActionResponse:
        """
        Admin xác nhận đơn hàng (PENDING -> PROCESSING).
        Hỗ trợ danh sách 1 hoặc nhiều đơn hàng.
        - Nếu thanh toán là BANK_TRANSFER (QR), tự động xác nhận đã thanh toán (payment_status = PAID).
        - Ghi log vào order_logs.
        """
        results: list[BulkOrderActionResultItem] = []
        success_count = 0

        # Loại bỏ trùng lặp order_ids
        unique_order_ids = list(dict.fromkeys(order_ids))
        orders = self.repository.get_orders_by_ids(unique_order_ids, for_update=True)
        order_map = {o.order_id: o for o in orders}

        now_time = datetime.now(UTC)

        for oid in unique_order_ids:
            order = order_map.get(oid)
            if not order:
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        message="Đơn hàng không tồn tại trong hệ thống.",
                    )
                )
                continue

            if order.status != OrderStatus.PENDING.value:
                prev_status = order.status
                results.append(
                    BulkOrderActionResultItem(
                        order_id=oid,
                        success=False,
                        previous_status=prev_status,
                        current_status=prev_status,
                        message=f"Không thể xác nhận đơn hàng đang ở trạng thái '{prev_status}'. Chỉ xác nhận đơn 'PENDING'.",
                    )
                )
                continue

            # Chuyển trạng thái
            order.status = OrderStatus.PROCESSING.value
            order.updated_at = now_time

            # Nếu thanh toán là chuyển khoản QR (BANK_TRANSFER), đồng thời cập nhật thanh toán thành công
            if order.payment_method == PaymentMethod.BANK_TRANSFER.value and order.payment_status != PaymentStatus.PAID.value:
                order.payment_status = PaymentStatus.PAID.value
                order.payment_date = now_time

            log_desc = note.strip() if note and note.strip() else "Shop đã xác nhận đơn hàng và đang chuẩn bị hàng để giao đến bạn"
            self.repository.add_order_log(
                order_id=order.order_id,
                status=OrderStatus.PROCESSING.value,
                description=log_desc,
                user_id=admin_id,
            )

            success_count += 1
            results.append(
                BulkOrderActionResultItem(
                    order_id=oid,
                    success=True,
                    previous_status=OrderStatus.PENDING.value,
                    current_status=OrderStatus.PROCESSING.value,
                    message="Xác nhận đơn hàng thành công.",
                )
            )

        if success_count > 0:
            self.repository.commit()

        return BulkOrderActionResponse(
            total_requested=len(unique_order_ids),
            success_count=success_count,
            failure_count=len(unique_order_ids) - success_count,
            results=results,
        )

    def admin_cancel_order(
        self,
        admin_id: UUID,
        order_id: str,
        request: AdminCancelOrderRequest,
        role_type: CancelledByType = CancelledByType.ADMIN,
    ) -> OrderActionResponse:
        """Admin / ShopOwner hủy đơn hàng với lý do chuẩn hóa theo catalog."""
        order = self.repository.get_admin_order_by_id(order_id=order_id)
        if not order:
            raise NotFoundException("Đơn hàng", order_id)

        if order.status in {OrderStatus.COMPLETED.value, OrderStatus.CANCELLED.value}:
            raise AppException(
                status_code=409,
                message=f"Đơn hàng đang ở trạng thái '{order.status}', không thể thực hiện hủy.",
                error_code="INVALID_ORDER_STATE",
            )

        reason_code_str = request.reason_code.value
        reason_label = CANCEL_REASON_TEXT.get(reason_code_str, reason_code_str)

        custom_reason = (
            request.custom_reason.strip() if request.custom_reason is not None else ""
        )

        if request.reason_code == AdminCancelReason.OTHER:
            if not custom_reason:
                raise AppException(
                    status_code=400,
                    message="Vui lòng nhập ghi chú chi tiết khi chọn lý do OTHER.",
                    error_code="INVALID_REASON",
                )
            display_reason = f"Lý do khác: {custom_reason}"
            log_reason = f"[{reason_code_str}] Lý do khác: {custom_reason}"
        elif custom_reason:
            display_reason = f"{reason_label} (Ghi chú: {custom_reason})"
            log_reason = f"[{reason_code_str}] {reason_label} (Ghi chú: {custom_reason})"
        else:
            display_reason = reason_label
            log_reason = f"[{reason_code_str}] {reason_label}"

        self.repository.restore_inventory(order=order)

        cancelled_now = datetime.now(UTC)
        actor_name = (
            "Quản trị viên" if role_type == CancelledByType.ADMIN else "Chủ cửa hàng"
        )
        log_desc = (
            f"{actor_name} (ID: {admin_id}) hủy đơn hàng. Lý do: {log_reason}."
        )

        updated_order = self.repository.cancel_order_record(
            order=order,
            cancel_reason=display_reason,
            cancelled_by_type=role_type.value,
            cancelled_by_id=admin_id,
            cancelled_at=cancelled_now,
            log_description=log_desc,
        )

        return OrderActionResponse(
            order_id=updated_order.order_id,
            status=OrderStatus.CANCELLED,
            message=f"{actor_name} đã hủy đơn hàng thành công.",
            cancel_reason=updated_order.cancel_reason,
            cancelled_by_type=updated_order.cancelled_by_type,
            cancelled_at=updated_order.cancelled_at,
        )
