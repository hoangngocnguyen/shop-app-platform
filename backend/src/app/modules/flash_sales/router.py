from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.pagination import PaginatedResponse
from src.app.core.response import ApiResponse, success_response
from src.app.modules.flash_sales.schema import (
    ActiveFlashSaleResponse,
    FlashSaleItemResponse,
)
from src.app.modules.flash_sales.service import FlashSaleService

router = APIRouter(prefix="/flash-sales", tags=["Flash Sale (Client)"])


@router.get(
    "/active",
    response_model=ApiResponse[ActiveFlashSaleResponse],
    summary="Lấy danh sách khung giờ Flash Sale đang diễn ra & sắp diễn ra",
)
def get_active_flash_sales(
    db: Session = Depends(get_db),
) -> ApiResponse[ActiveFlashSaleResponse]:
    service = FlashSaleService(db)
    data = service.get_active_flash_sales()
    return success_response(data=data, message="Lấy danh sách Flash Sale thành công")


@router.get(
    "/slots/{slot_id}/items",
    response_model=ApiResponse[PaginatedResponse[FlashSaleItemResponse]],
    summary="Lấy danh sách sản phẩm trong một khung giờ Flash Sale (phân trang)",
)
def get_flash_sale_slot_items(
    slot_id: int = Path(..., gt=0),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[FlashSaleItemResponse]]:
    service = FlashSaleService(db)
    data = service.get_slot_items_paginated(
        slot_id=slot_id, page=page, page_size=page_size
    )
    return success_response(data=data, message="Lấy danh sách sản phẩm Flash Sale thành công")
