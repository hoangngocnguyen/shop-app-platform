import logging
from datetime import UTC, date, datetime, time
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from src.app.core.exceptions import (
    BadRequestException,
    DuplicateException,
    NotFoundException,
)
from src.app.core.pagination import PaginatedResponse, PaginationParams, paginate_query
from src.app.modules.products.model import Product
from src.app.modules.admin.stock_receipts.model import StockReceipt, StockReceiptItem
from src.app.modules.admin.stock_receipts.schema import (
    StockReceiptCreate,
    StockReceiptFilterParams,
    StockReceiptItemInput,
    StockReceiptPatch,
    StockReceiptStatus,
    StockReceiptUpdate,
)

logger = logging.getLogger(__name__)


class StockReceiptService:
    """
    Service xử lý nghiệp vụ quản lý nhập kho theo lô (Stock Receipts) cho Admin.
    """

    # ==========================================================================
    # PRIVATE HELPERS
    # ==========================================================================
    @staticmethod
    def _to_start_of_day(value: date | datetime) -> datetime:
        if isinstance(value, datetime):
            return value if value.tzinfo else value.replace(tzinfo=UTC)
        return datetime.combine(value, time.min, tzinfo=UTC)

    @staticmethod
    def _to_end_of_day(value: date | datetime) -> datetime:
        if isinstance(value, datetime):
            return value if value.tzinfo else value.replace(tzinfo=UTC)
        return datetime.combine(value, time.max, tzinfo=UTC)

    @staticmethod
    def _format_receipt_code(receipt_id: int) -> str:
        """
        Sinh mã phiếu nhập kho theo ngày và receipt_id sau khi flush: PN-YYYYMMDD-XXXX.
        """
        return f"PN-{datetime.now(UTC).strftime('%Y%m%d')}-{receipt_id:04d}"

    @staticmethod
    def _get_receipt_or_404(
        db: Session,
        receipt_id: int,
        *,
        with_items: bool = False,
        for_update: bool = False,
    ) -> StockReceipt:
        """
        Truy vấn phiếu nhập kho theo ID; ném NotFoundException (404) nếu không tồn tại.
        """
        query = select(StockReceipt).where(StockReceipt.receipt_id == receipt_id)
        if with_items:
            query = query.options(
                selectinload(StockReceipt.items).joinedload(StockReceiptItem.product)
            )
        if for_update:
            query = query.with_for_update()

        receipt = db.scalar(query)
        if not receipt:
            raise NotFoundException(
                resource="Phiếu nhập kho",
                id_or_slug=receipt_id,
                message=f"Không tìm thấy phiếu nhập kho với mã ID '{receipt_id}'",
            )
        return receipt

    @staticmethod
    def _ensure_draft(receipt: StockReceipt, action_label: str) -> None:
        """
        Chỉ cho phép thao tác khi phiếu đang ở trạng thái DRAFT.
        """
        if receipt.status != StockReceiptStatus.DRAFT.value:
            raise BadRequestException(
                message=(
                    f"Không thể {action_label} phiếu nhập kho ở trạng thái "
                    f"'{receipt.status}'. Chỉ áp dụng cho phiếu 'DRAFT'."
                ),
                error_code="INVALID_STOCK_RECEIPT_STATUS",
            )

    @staticmethod
    def _build_items_and_totals(
        db: Session,
        items_input: list[StockReceiptItemInput],
    ) -> tuple[list[StockReceiptItem], int, int, Decimal]:
        """
        Kiểm tra sự tồn tại của sản phẩm và tính thành tiền từng dòng + tổng hợp lô.
        """
        product_ids = [item.product_id for item in items_input]
        existing_ids = set(
            db.scalars(
                select(Product.product_id).where(Product.product_id.in_(product_ids))
            ).all()
        )
        missing_ids = [pid for pid in product_ids if pid not in existing_ids]
        if missing_ids:
            raise NotFoundException(
                resource="Sản phẩm",
                id_or_slug=missing_ids[0],
                message=f"Không tìm thấy sản phẩm với ID: {', '.join(map(str, missing_ids))}",
            )

        receipt_items: list[StockReceiptItem] = []
        total_quantity = 0
        total_amount = Decimal("0.00")

        for item in items_input:
            subtotal = (Decimal(item.quantity) * item.import_price).quantize(
                Decimal("0.01")
            )
            receipt_items.append(
                StockReceiptItem(
                    product_id=item.product_id,
                    quantity=item.quantity,
                    import_price=item.import_price,
                    subtotal=subtotal,
                )
            )
            total_quantity += item.quantity
            total_amount += subtotal

        return receipt_items, len(receipt_items), total_quantity, total_amount

    @staticmethod
    def _apply_stock_increase(db: Session, items: list[StockReceiptItem]) -> None:
        """
        Khóa các bản ghi sản phẩm theo thứ tự ID tăng dần (SELECT FOR UPDATE)
        và cộng dồn tồn kho `product.quantity += item.quantity`.
        """
        if not items:
            raise BadRequestException(
                message="Phiếu nhập kho phải có ít nhất 1 sản phẩm để hoàn thành",
                error_code="EMPTY_STOCK_RECEIPT",
            )

        sorted_items = sorted(items, key=lambda item: item.product_id)
        product_ids = [item.product_id for item in sorted_items]

        locked_products = db.scalars(
            select(Product)
            .where(Product.product_id.in_(product_ids))
            .order_by(Product.product_id.asc())
            .with_for_update()
        ).all()
        product_map = {product.product_id: product for product in locked_products}

        for item in sorted_items:
            product = product_map.get(item.product_id)
            if not product:
                raise NotFoundException(
                    resource="Sản phẩm",
                    id_or_slug=item.product_id,
                    message=f"Sản phẩm ID '{item.product_id}' không còn tồn tại trong hệ thống",
                )
            product.quantity += item.quantity

    # ==========================================================================
    # PUBLIC ADMIN SERVICE METHODS
    # ==========================================================================
    @staticmethod
    def get_stock_receipts(
        db: Session,
        pagination: PaginationParams,
        filters: StockReceiptFilterParams,
    ) -> PaginatedResponse[StockReceipt]:
        """
        Lấy danh sách phiếu nhập kho có phân trang, tìm kiếm và lọc trạng thái/ngày.
        """
        query = select(StockReceipt)

        if filters.search and filters.search.strip():
            keyword = f"%{filters.search.strip()}%"
            query = query.where(
                or_(
                    StockReceipt.receipt_code.ilike(keyword),
                    StockReceipt.supplier_name.ilike(keyword),
                )
            )

        if filters.status is not None:
            query = query.where(StockReceipt.status == filters.status.value)

        if filters.from_date is not None:
            start_dt = StockReceiptService._to_start_of_day(filters.from_date)
            query = query.where(StockReceipt.created_at >= start_dt)

        if filters.to_date is not None:
            end_dt = StockReceiptService._to_end_of_day(filters.to_date)
            query = query.where(StockReceipt.created_at <= end_dt)

        query = query.order_by(StockReceipt.receipt_id.desc())
        return paginate_query(db=db, query=query, pagination=pagination)

    @staticmethod
    def get_stock_receipt_detail(db: Session, receipt_id: int) -> StockReceipt:
        """
        Xem chi tiết một phiếu nhập kho kèm toàn bộ danh sách sản phẩm trong lô.
        """
        return StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True
        )

    @staticmethod
    def create_stock_receipt(
        db: Session,
        data: StockReceiptCreate,
    ) -> StockReceipt:
        """
        Tạo mới phiếu nhập kho (DRAFT hoặc chốt nhập kho ngay COMPLETED).
        """
        if data.receipt_code:
            existing_code = db.scalar(
                select(StockReceipt.receipt_id).where(
                    StockReceipt.receipt_code == data.receipt_code
                )
            )
            if existing_code:
                raise DuplicateException(
                    field="Mã phiếu nhập kho",
                    value=data.receipt_code,
                )
            receipt_code = data.receipt_code
        else:
            receipt_code = f"TMP-{uuid4().hex[:20]}"

        receipt_items, total_items, total_quantity, total_amount = (
            StockReceiptService._build_items_and_totals(db, data.items)
        )

        is_completed = data.status == StockReceiptStatus.COMPLETED.value
        receipt = StockReceipt(
            receipt_code=receipt_code,
            supplier_name=data.supplier_name,
            status=data.status,
            note=data.note,
            total_items=total_items,
            total_quantity=total_quantity,
            total_amount=total_amount,
            imported_at=datetime.now(UTC) if is_completed else None,
            items=receipt_items,
        )

        db.add(receipt)
        db.flush()

        if not data.receipt_code:
            receipt.receipt_code = StockReceiptService._format_receipt_code(
                receipt.receipt_id
            )

        if is_completed:
            StockReceiptService._apply_stock_increase(db, receipt.items)

        db.commit()
        logger.info(
            "Created stock receipt %s (status=%s, total_items=%d, total_quantity=%d)",
            receipt.receipt_code,
            receipt.status,
            receipt.total_items,
            receipt.total_quantity,
        )
        return StockReceiptService._get_receipt_or_404(
            db, receipt.receipt_id, with_items=True
        )

    @staticmethod
    def update_stock_receipt(
        db: Session,
        receipt_id: int,
        data: StockReceiptUpdate,
    ) -> StockReceipt:
        """
        Cập nhật toàn bộ thông tin phiếu nhập kho nháp (PUT).
        """
        receipt = StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True, for_update=True
        )
        StockReceiptService._ensure_draft(receipt, "cập nhật")

        receipt_items, total_items, total_quantity, total_amount = (
            StockReceiptService._build_items_and_totals(db, data.items)
        )

        receipt.supplier_name = data.supplier_name
        receipt.note = data.note
        receipt.total_items = total_items
        receipt.total_quantity = total_quantity
        receipt.total_amount = total_amount

        receipt.items.clear()
        db.flush()
        receipt.items.extend(receipt_items)

        db.commit()
        return StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True
        )

    @staticmethod
    def patch_stock_receipt(
        db: Session,
        receipt_id: int,
        data: StockReceiptPatch,
    ) -> StockReceipt:
        """
        Cập nhật từng phần thông tin phiếu nhập kho nháp (PATCH).
        """
        receipt = StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True, for_update=True
        )
        StockReceiptService._ensure_draft(receipt, "cập nhật")

        fields_set = data.model_fields_set

        if "supplier_name" in fields_set and data.supplier_name is not None:
            receipt.supplier_name = data.supplier_name

        if "note" in fields_set:
            receipt.note = data.note

        if "items" in fields_set and data.items is not None:
            receipt_items, total_items, total_quantity, total_amount = (
                StockReceiptService._build_items_and_totals(db, data.items)
            )
            receipt.total_items = total_items
            receipt.total_quantity = total_quantity
            receipt.total_amount = total_amount

            receipt.items.clear()
            db.flush()
            receipt.items.extend(receipt_items)

        db.commit()
        return StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True
        )

    @staticmethod
    def complete_stock_receipt(db: Session, receipt_id: int) -> StockReceipt:
        """
        Xác nhận hoàn thành phiếu nhập kho (DRAFT -> COMPLETED) và cộng tồn kho.
        """
        receipt = StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True, for_update=True
        )
        StockReceiptService._ensure_draft(receipt, "hoàn thành")

        total_quantity = 0
        total_amount = Decimal("0.00")
        for item in receipt.items:
            item.subtotal = (Decimal(item.quantity) * item.import_price).quantize(
                Decimal("0.01")
            )
            total_quantity += item.quantity
            total_amount += item.subtotal

        receipt.total_items = len(receipt.items)
        receipt.total_quantity = total_quantity
        receipt.total_amount = total_amount

        StockReceiptService._apply_stock_increase(db, receipt.items)

        receipt.status = StockReceiptStatus.COMPLETED.value
        receipt.imported_at = datetime.now(UTC)

        db.commit()
        logger.info(
            "Completed stock receipt %s (id=%d, total_quantity=%d)",
            receipt.receipt_code,
            receipt.receipt_id,
            receipt.total_quantity,
        )
        return StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True
        )

    @staticmethod
    def cancel_stock_receipt(db: Session, receipt_id: int) -> StockReceipt:
        """
        Hủy phiếu nhập kho ở trạng thái nháp (DRAFT -> CANCELLED).
        """
        receipt = StockReceiptService._get_receipt_or_404(
            db, receipt_id, for_update=True
        )
        StockReceiptService._ensure_draft(receipt, "hủy")

        receipt.status = StockReceiptStatus.CANCELLED.value
        db.commit()
        logger.info("Cancelled stock receipt %s (id=%d)", receipt.receipt_code, receipt_id)
        return StockReceiptService._get_receipt_or_404(
            db, receipt_id, with_items=True
        )

    @staticmethod
    def delete_stock_receipt(db: Session, receipt_id: int) -> None:
        """
        Xóa phiếu nhập kho (chỉ cho phép khi status là DRAFT hoặc CANCELLED; chặn xóa COMPLETED).
        """
        receipt = StockReceiptService._get_receipt_or_404(
            db, receipt_id, for_update=True
        )
        if receipt.status not in (
            StockReceiptStatus.DRAFT.value,
            StockReceiptStatus.CANCELLED.value,
        ):
            raise BadRequestException(
                message=(
                    f"Không thể xóa phiếu nhập kho ở trạng thái '{receipt.status}'. "
                    "Chỉ cho phép xóa phiếu 'DRAFT' hoặc 'CANCELLED'."
                ),
                error_code="INVALID_STOCK_RECEIPT_STATUS",
            )

        db.delete(receipt)
        db.commit()
        logger.info("Deleted stock receipt %s (id=%d, status=%s)", receipt.receipt_code, receipt_id, receipt.status)
