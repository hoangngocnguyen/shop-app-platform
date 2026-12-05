from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Path, Query, UploadFile, status
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.deps import require_role
from src.app.core.pagination import PaginatedResponse
from src.app.core.response import ApiResponse, success_response
from src.app.modules.flash_sales.schema import (
    FlashSaleCampaignClone,
    FlashSaleCampaignCreate,
    FlashSaleCampaignDetailResponse,
    FlashSaleCampaignResponse,
    FlashSaleCampaignUpdate,
    FlashSaleItemBulkCreate,
    FlashSaleItemResponse,
    FlashSaleItemUpdate,
    FlashSaleSlotCreate,
    FlashSaleSlotItemsActiveResult,
    FlashSaleSlotItemsActiveUpdate,
    FlashSaleSlotResponse,
    FlashSaleSlotUpdate,
)
from src.app.modules.flash_sales.service import FlashSaleService

admin_flash_sale_router = APIRouter(
    prefix="/admin/flash-sales",
    tags=["Flash Sale (Admin)"],
    dependencies=[Depends(require_role("ADMIN"))],
)


@admin_flash_sale_router.get(
    "/campaigns",
    response_model=ApiResponse[PaginatedResponse[FlashSaleCampaignResponse]],
    summary="Danh sách chiến dịch Flash Sale",
)
def list_campaigns(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    is_active: bool | None = Query(None),
    period: str | None = Query(None, pattern="^(upcoming|ongoing|ended)$"),
    search: str | None = Query(None, max_length=255),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[FlashSaleCampaignResponse]]:
    data = FlashSaleService(db).list_campaigns(
        page=page,
        page_size=page_size,
        is_active=is_active,
        time_filter=period,
        search=search,
    )
    return success_response(data=data)


@admin_flash_sale_router.post(
    "/campaigns",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[FlashSaleCampaignResponse],
    summary="Tạo chiến dịch Flash Sale mới",
)
async def create_campaign(
    name: Annotated[str, Form(min_length=1, max_length=255)],
    start_at: Annotated[datetime, Form()],
    end_at: Annotated[datetime, Form()],
    slug: Annotated[str | None, Form(max_length=255)] = None,
    description: Annotated[str | None, Form()] = None,
    is_active: Annotated[bool, Form()] = True,
    banner: UploadFile | None = File(None),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleCampaignResponse]:
    payload = FlashSaleCampaignCreate(
        name=name,
        slug=slug,
        description=description,
        start_at=start_at,
        end_at=end_at,
        is_active=is_active,
    )
    data = await FlashSaleService(db).create_campaign(payload, banner=banner)
    return success_response(data=data, message="Tạo chiến dịch Flash Sale thành công")


@admin_flash_sale_router.get(
    "/campaigns/{campaign_id}",
    response_model=ApiResponse[FlashSaleCampaignDetailResponse],
    summary="Chi tiết chiến dịch Flash Sale kèm khung giờ & sản phẩm",
)
def get_campaign_detail(
    campaign_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleCampaignDetailResponse]:
    data = FlashSaleService(db).get_campaign_detail(campaign_id)
    return success_response(data=data)


@admin_flash_sale_router.post(
    "/campaigns/{campaign_id}/clone",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[FlashSaleCampaignDetailResponse],
    summary="Nhân bản cấu hình chiến dịch Flash Sale",
)
def clone_campaign(
    payload: FlashSaleCampaignClone,
    campaign_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleCampaignDetailResponse]:
    data = FlashSaleService(db).clone_campaign(campaign_id, payload)
    return success_response(
        data=data, message="Đã tạo bản nháp chiến dịch từ cấu hình cũ"
    )


@admin_flash_sale_router.patch(
    "/campaigns/{campaign_id}",
    response_model=ApiResponse[FlashSaleCampaignResponse],
    summary="Cập nhật chiến dịch Flash Sale",
)
async def update_campaign(
    campaign_id: int = Path(..., gt=0),
    name: Annotated[str | None, Form(min_length=1, max_length=255)] = None,
    slug: Annotated[str | None, Form(min_length=1, max_length=255)] = None,
    description: Annotated[str | None, Form()] = None,
    start_at: Annotated[datetime | None, Form()] = None,
    end_at: Annotated[datetime | None, Form()] = None,
    is_active: Annotated[bool | None, Form()] = None,
    banner: UploadFile | None = File(None),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleCampaignResponse]:
    payload = FlashSaleCampaignUpdate(
        name=name,
        slug=slug,
        description=description,
        start_at=start_at,
        end_at=end_at,
        is_active=is_active,
    )
    data = await FlashSaleService(db).update_campaign(
        campaign_id, payload, banner=banner
    )
    return success_response(data=data, message="Cập nhật chiến dịch thành công")


@admin_flash_sale_router.delete(
    "/campaigns/{campaign_id}",
    response_model=ApiResponse[None],
    summary="Xóa chiến dịch Flash Sale",
)
async def delete_campaign(
    campaign_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[None]:
    await FlashSaleService(db).delete_campaign(campaign_id)
    return success_response(message="Xóa chiến dịch thành công")


# ==============================================================================
# SLOTS
# ==============================================================================


@admin_flash_sale_router.post(
    "/campaigns/{campaign_id}/slots",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[FlashSaleSlotResponse],
    summary="Tạo khung giờ mới cho chiến dịch",
)
def create_slot(
    payload: FlashSaleSlotCreate,
    campaign_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleSlotResponse]:
    data = FlashSaleService(db).create_slot(campaign_id, payload)
    return success_response(data=data, message="Tạo khung giờ thành công")


@admin_flash_sale_router.patch(
    "/slots/{slot_id}",
    response_model=ApiResponse[FlashSaleSlotResponse],
    summary="Cập nhật khung giờ Flash Sale",
)
def update_slot(
    payload: FlashSaleSlotUpdate,
    slot_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleSlotResponse]:
    data = FlashSaleService(db).update_slot(slot_id, payload)
    return success_response(data=data, message="Cập nhật khung giờ thành công")


@admin_flash_sale_router.delete(
    "/slots/{slot_id}",
    response_model=ApiResponse[None],
    summary="Xóa khung giờ Flash Sale",
)
def delete_slot(
    slot_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[None]:
    FlashSaleService(db).delete_slot(slot_id)
    return success_response(message="Xóa khung giờ thành công")


@admin_flash_sale_router.post(
    "/slots/{slot_id}/warmup",
    response_model=ApiResponse[dict[str, int]],
    summary="Đồng bộ (warm-up) tồn kho khung giờ lên Redis",
)
def warmup_slot_redis(
    slot_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[dict[str, int]]:
    count = FlashSaleService(db).warmup_slot_to_redis(slot_id)
    return success_response(
        data={"warmed_items": count},
        message=f"Đã warm-up {count} sản phẩm lên Redis",
    )


@admin_flash_sale_router.patch(
    "/slots/{slot_id}/items/active",
    response_model=ApiResponse[FlashSaleSlotItemsActiveResult],
    summary="Cập nhật trạng thái toàn bộ sản phẩm trong khung giờ",
)
def set_slot_items_active(
    payload: FlashSaleSlotItemsActiveUpdate,
    slot_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleSlotItemsActiveResult]:
    data = FlashSaleService(db).set_slot_items_active(slot_id, payload.is_active)
    return success_response(
        data=data,
        message="Đã cập nhật trạng thái toàn bộ sản phẩm trong khung giờ",
    )


# ==============================================================================
# ITEMS
# ==============================================================================


@admin_flash_sale_router.get(
    "/slots/{slot_id}/product-candidates",
    response_model=ApiResponse[PaginatedResponse[dict]],
    summary="Danh sách ứng viên sản phẩm cho slot và trạng thái trùng lịch",
)
def get_slot_product_candidates(
    slot_id: int = Path(..., gt=0),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=255),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[dict]]:
    data = FlashSaleService(db).get_slot_product_candidates(slot_id, page, page_size, search)
    return success_response(data=data)


@admin_flash_sale_router.post(
    "/slots/{slot_id}/items",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[list[FlashSaleItemResponse]],
    summary="Thêm sản phẩm vào khung giờ Flash Sale",
)
def add_items_to_slot(
    payload: FlashSaleItemBulkCreate,
    slot_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[list[FlashSaleItemResponse]]:
    data = FlashSaleService(db).add_items_to_slot(slot_id, payload)
    return success_response(data=data, message="Thêm sản phẩm vào khung giờ thành công")


@admin_flash_sale_router.patch(
    "/items/{item_id}",
    response_model=ApiResponse[FlashSaleItemResponse],
    summary="Cập nhật giá, quota, allow_cod, limit_per_user của sản phẩm Flash Sale",
)
def update_flash_sale_item(
    payload: FlashSaleItemUpdate,
    item_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[FlashSaleItemResponse]:
    data = FlashSaleService(db).update_item(item_id, payload)
    return success_response(
        data=data, message="Cập nhật sản phẩm Flash Sale thành công"
    )


@admin_flash_sale_router.delete(
    "/items/{item_id}",
    response_model=ApiResponse[None],
    summary="Xóa sản phẩm khỏi khung giờ Flash Sale",
)
def delete_flash_sale_item(
    item_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
) -> ApiResponse[None]:
    FlashSaleService(db).delete_item(item_id)
    return success_response(message="Xóa sản phẩm khỏi khung giờ thành công")
