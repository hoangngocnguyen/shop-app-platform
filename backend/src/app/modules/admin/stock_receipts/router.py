from datetime import date, datetime

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.deps import require_role
from src.app.core.pagination import PaginatedResponse, PaginationParams
from src.app.core.response import ApiResponse, success_response
from src.app.modules.admin.stock_receipts.schema import (
    StockReceiptCreate,
    StockReceiptDetailResponse,
    StockReceiptFilterParams,
    StockReceiptPatch,
    StockReceiptStatus,
    StockReceiptSummaryResponse,
)
from src.app.modules.admin.stock_receipts.service import StockReceiptService

admin_stock_receipt_router = APIRouter(
    prefix="/admin/stock-receipts",
    tags=["Admin Stock Receipts - Quản trị Nhập kho"],
    dependencies=[Depends(require_role("ADMIN"))],
)


@admin_stock_receipt_router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[StockReceiptSummaryResponse]],
    status_code=status.HTTP_200_OK,
    summary="Danh sách phiếu nhập kho (Admin)",
    description="Lấy danh sách phiếu nhập kho có phân trang, tìm kiếm theo mã phiếu/nhà cung cấp và lọc theo trạng thái/khoảng ngày.",
)
def admin_get_stock_receipts(
    page: int = Query(default=1, ge=1, description="Trang hiện tại (bắt đầu từ 1)"),
    page_size: int = Query(
        default=10, ge=1, le=100, description="Số lượng mục mỗi trang (1 - 100)"
    ),
    search: str | None = Query(
        default=None,
        description="Tìm theo mã phiếu (receipt_code) hoặc tên nhà cung cấp (supplier_name)",
    ),
    receipt_status: StockReceiptStatus | None = Query(
        default=None,
        alias="status",
        description="Lọc theo trạng thái phiếu: DRAFT, COMPLETED, CANCELLED",
    ),
    from_date: date | datetime | None = Query(
        default=None, description="Lọc từ ngày (ISO-8601)"
    ),
    to_date: date | datetime | None = Query(
        default=None, description="Lọc đến ngày (ISO-8601)"
    ),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[StockReceiptSummaryResponse]]:
    """Endpoint lấy danh sách phiếu nhập kho có phân trang và bộ lọc."""
    pagination = PaginationParams(page=page, page_size=page_size)
    filters = StockReceiptFilterParams(
        search=search,
        status=receipt_status,
        from_date=from_date,
        to_date=to_date,
    )
    result = StockReceiptService.get_stock_receipts(
        db=db,
        pagination=pagination,
        filters=filters,
    )
    return success_response(
        data=result,
        message="Lấy danh sách phiếu nhập kho thành công",
    )


@admin_stock_receipt_router.post(
    "",
    response_model=ApiResponse[StockReceiptDetailResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Tạo mới phiếu nhập kho (Admin)",
    description="Tạo phiếu nhập kho mới ở trạng thái DRAFT (nháp) hoặc COMPLETED (chốt và cộng tồn kho ngay lập tức).",
)
def admin_create_stock_receipt(
    payload: StockReceiptCreate,
    db: Session = Depends(get_db),
) -> ApiResponse[StockReceiptDetailResponse]:
    """Endpoint tạo mới phiếu nhập kho."""
    receipt = StockReceiptService.create_stock_receipt(db=db, data=payload)
    return success_response(
        data=receipt,
        message="Tạo phiếu nhập kho thành công",
    )


@admin_stock_receipt_router.get(
    "/{receipt_id}",
    response_model=ApiResponse[StockReceiptDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Xem chi tiết phiếu nhập kho (Admin)",
    description="Lấy thông tin chi tiết của một phiếu nhập kho cùng toàn bộ danh sách sản phẩm trong lô.",
)
def admin_get_stock_receipt_detail(
    receipt_id: int = Path(..., gt=0, description="Mã ID phiếu nhập kho"),
    db: Session = Depends(get_db),
) -> ApiResponse[StockReceiptDetailResponse]:
    """Endpoint xem chi tiết phiếu nhập kho."""
    receipt = StockReceiptService.get_stock_receipt_detail(
        db=db, receipt_id=receipt_id
    )
    return success_response(
        data=receipt,
        message="Lấy chi tiết phiếu nhập kho thành công",
    )


@admin_stock_receipt_router.patch(
    "/{receipt_id}",
    response_model=ApiResponse[StockReceiptDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Cập nhật từng phần phiếu nhập kho nháp (Admin)",
    description="Cập nhật linh hoạt một hoặc nhiều trường (supplier_name, note, items) cho phiếu đang ở trạng thái DRAFT.",
)
def admin_patch_stock_receipt(
    payload: StockReceiptPatch,
    receipt_id: int = Path(..., gt=0, description="Mã ID phiếu nhập kho cần cập nhật"),
    db: Session = Depends(get_db),
) -> ApiResponse[StockReceiptDetailResponse]:
    """Endpoint cập nhật từng phần phiếu nhập kho nháp (PATCH)."""
    receipt = StockReceiptService.patch_stock_receipt(
        db=db, receipt_id=receipt_id, data=payload
    )
    return success_response(
        data=receipt,
        message="Cập nhật phiếu nhập kho thành công",
    )


@admin_stock_receipt_router.post(
    "/{receipt_id}/complete",
    response_model=ApiResponse[StockReceiptDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Hoàn thành phiếu nhập kho & cộng tồn kho (Admin)",
    description="Chuyển phiếu từ DRAFT sang COMPLETED trong 1 Database Transaction, khóa sản phẩm và cộng dồn quantity vào kho.",
)
def admin_complete_stock_receipt(
    receipt_id: int = Path(..., gt=0, description="Mã ID phiếu nhập kho cần hoàn thành"),
    db: Session = Depends(get_db),
) -> ApiResponse[StockReceiptDetailResponse]:
    """Endpoint xác nhận hoàn thành phiếu nhập kho."""
    receipt = StockReceiptService.complete_stock_receipt(
        db=db, receipt_id=receipt_id
    )
    return success_response(
        data=receipt,
        message="Hoàn thành nhập kho và cập nhật tồn kho thành công",
    )


@admin_stock_receipt_router.post(
    "/{receipt_id}/cancel",
    response_model=ApiResponse[StockReceiptDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Hủy phiếu nhập kho nháp (Admin)",
    description="Chuyển phiếu từ DRAFT sang CANCELLED, không làm thay đổi tồn kho sản phẩm.",
)
def admin_cancel_stock_receipt(
    receipt_id: int = Path(..., gt=0, description="Mã ID phiếu nhập kho cần hủy"),
    db: Session = Depends(get_db),
) -> ApiResponse[StockReceiptDetailResponse]:
    """Endpoint hủy phiếu nhập kho nháp."""
    receipt = StockReceiptService.cancel_stock_receipt(
        db=db, receipt_id=receipt_id
    )
    return success_response(
        data=receipt,
        message="Đã hủy phiếu nhập kho thành công",
    )


@admin_stock_receipt_router.delete(
    "/{receipt_id}",
    response_model=ApiResponse[None],
    status_code=status.HTTP_200_OK,
    summary="Xóa phiếu nhập kho nháp / đã hủy (Admin)",
    description="Xóa vĩnh viễn phiếu nhập kho khi trạng thái là DRAFT hoặc CANCELLED. Chặn xóa phiếu đã COMPLETED.",
)
def admin_delete_stock_receipt(
    receipt_id: int = Path(..., gt=0, description="Mã ID phiếu nhập kho cần xóa"),
    db: Session = Depends(get_db),
) -> ApiResponse[None]:
    """Endpoint xóa phiếu nhập kho nháp."""
    StockReceiptService.delete_stock_receipt(db=db, receipt_id=receipt_id)
    return success_response(
        data=None,
        message=f"Đã xóa thành công phiếu nhập kho ID {receipt_id}",
    )
