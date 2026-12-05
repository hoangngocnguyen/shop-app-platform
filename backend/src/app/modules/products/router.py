from decimal import Decimal

from fastapi import APIRouter, Depends, Path, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from src.app.core.auth import get_jwt_payload
from src.app.core.database import get_db
from src.app.core.pagination import PaginatedResponse, PaginationParams
from src.app.core.response import ApiResponse, success_response
from src.app.modules.flash_sales.pricing import resolve_effective_price
from src.app.modules.flash_sales.service import FlashSaleService
from src.app.modules.products.schema import (
    PriceOptionDTO,
    PublicProductDetailResponse,
    PublicProductResponse,
)
from src.app.modules.products.service import ProductService
from src.app.modules.users.model import User

# Khởi tạo Router cho phân hệ Client / Public Products
router = APIRouter(
    prefix="/products",
    tags=["Products - Sản phẩm (Client)"],
)
optional_bearer = HTTPBearer(auto_error=False)


@router.get(
    "/price-options",
    response_model=ApiResponse[list[PriceOptionDTO]],
    status_code=status.HTTP_200_OK,
    summary="Lấy metadata các dải giá cố định (Client)",
    description="Trả về danh sách mapping dải giá để Frontend render các nút Filter nhanh (Dưới 500k, 500k-1tr, 1tr-3tr,...).",
)
def get_price_options() -> ApiResponse[list[PriceOptionDTO]]:
    """
    Endpoint lấy metadata dải giá cố định:
    """
    options = ProductService.get_price_options()
    return success_response(
        data=options,
        message="Lấy danh sách dải giá thành công",
    )


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[PublicProductResponse]],
    status_code=status.HTTP_200_OK,
    summary="Lọc và tìm kiếm danh sách sản phẩm (Client)",
    description="API chính cho trang chủ và trang danh mục sản phẩm của khách hàng. Hỗ trợ lọc theo danh mục, dải giá, từ khóa và sắp xếp.",
)
def get_products(
    page: int = Query(default=1, ge=1, description="Số trang hiện tại (bắt đầu từ 1)"),
    page_size: int = Query(
        default=12,
        ge=1,
        le=100,
        description="Số lượng mục mỗi trang (mặc định phía Client là 12)",
    ),
    category_slug: str | None = Query(
        default=None, description="Lọc theo slug danh mục (VD: dien-thoai, laptop)"
    ),
    search: str | None = Query(
        default=None, description="Từ khóa tìm kiếm theo tên sản phẩm"
    ),
    price_option: str | None = Query(
        default=None,
        description="Key dải giá cố định: duoi-500k, 500k-1trieu, 1trieu-3trieu, 3trieu-5trieu, tren-5trieu",
    ),
    min_price: Decimal | None = Query(
        default=None, ge=0, description="Giá sàn tùy chỉnh (VNĐ)"
    ),
    max_price: Decimal | None = Query(
        default=None, ge=0, description="Giá trần tùy chỉnh (VNĐ)"
    ),
    sort_by: str = Query(
        default="newest",
        description="Tiêu chí sắp xếp: newest (Mới nhất), price_asc (Giá tăng dần), price_desc (Giá giảm dần), best_seller (Bán chạy nhất)",
    ),
    db: Session = Depends(get_db),
) -> ApiResponse[PaginatedResponse[PublicProductResponse]]:
    """
    Endpoint tìm kiếm & lọc sản phẩm nâng cao:
    - **search**: Nếu có truyền từ khóa search, hệ thống ưu tiên reset về page = 1.
    """
    # #1. Auto reset page: Nếu người dùng nhập từ khóa tìm kiếm mới, bắt đầu từ trang 1
    current_page = 1 if (search and page == 1) else page
    pagination = PaginationParams(page=current_page, page_size=page_size)

    # #2. Lấy danh sách sản phẩm phân trang (trả về PaginatedResponse chứa các ORM Product)
    paginated_result = ProductService.get_public_products(
        db=db,
        pagination=pagination,
        category_slug=category_slug,
        search=search,
        price_option=price_option,
        min_price=min_price,
        max_price=max_price,
        sort_by=sort_by,
    )

    # #3. Chuyển đổi danh sách Product ORM sang PublicProductResponse DTOs
    public_items = [
        PublicProductResponse.model_validate(p) for p in paginated_result.items
    ]
    result = PaginatedResponse[PublicProductResponse](
        items=public_items,
        total=paginated_result.total,
        page=paginated_result.page,
        page_size=paginated_result.page_size,
        total_pages=paginated_result.total_pages,
    )

    # #4. Trả về kết quả thành công
    return success_response(
        data=result,
        message="Lấy danh sách sản phẩm thành công",
    )


@router.get(
    "/{id}",
    response_model=ApiResponse[PublicProductDetailResponse],
    status_code=status.HTTP_200_OK,
    summary="Lấy chi tiết một sản phẩm theo ID (Client)",
    description="Lấy đầy đủ thông tin chi tiết của sản phẩm (Tên, giá gốc, giá sale, trạng thái còn hàng, rating, thương hiệu, danh mục cha).",
)
async def get_product_detail(
    id: int = Path(..., description="Mã định danh duy nhất của sản phẩm"),
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_bearer),
) -> ApiResponse[PublicProductDetailResponse]:
    """
    Endpoint lấy chi tiết sản phẩm:
    """
    # #1. Lấy thông tin sản phẩm từ database (ORM model)
    product = ProductService.get_product_detail(db=db, product_id=id)

    # #2. Chuyển đổi ORM model sang Pydantic DTO (PublicProductDetailResponse)
    product_detail = PublicProductDetailResponse.model_validate(product)

    # #3. Lấy thông tin flash sale và gán vào DTO
    user_id = None
    if credentials:
        payload = await get_jwt_payload(credentials)
        user = db.scalar(select(User).where(User.auth_user_id == payload["sub"]))
        user_id = user.user_id if user and not user.is_blocked else None
    flash_service = FlashSaleService(db)
    product_detail.flash_sale = flash_service.get_product_flash_sale_info(
        id, user_id=user_id
    )
    fs_item = flash_service.repo.get_active_items_for_products(
        [id], include_sold_out=True
    ).get(id)
    bought = (
        flash_service.repo.get_user_purchased_count(fs_item.flash_sale_item_id, user_id)
        if fs_item and user_id
        else 0
    )
    pricing = resolve_effective_price(product, fs_item, bought, 1)
    product_detail.effective_price = pricing.effective_price
    if product_detail.flash_sale:
        product_detail.flash_sale.eligible = pricing.is_flash_sale_applied
        product_detail.flash_sale.fallback_reason = pricing.fallback_reason

    # #4. Trả về response thành công
    return success_response(
        data=product_detail,
        message="Lấy thông tin chi tiết sản phẩm thành công",
    )


@router.get(
    "/{id}/related",
    response_model=ApiResponse[list[PublicProductResponse]],
    status_code=status.HTTP_200_OK,
    summary="Lấy danh sách sản phẩm liên quan (Client)",
    description="Lấy các sản phẩm có cùng danh mục với sản phẩm hiện tại, tự động loại trừ chính sản phẩm đang xem.",
)
def get_related_products(
    id: int = Path(..., description="ID sản phẩm đang xem"),
    limit: int = Query(
        default=4, ge=1, le=20, description="Số lượng sản phẩm liên quan cần lấy"
    ),
    db: Session = Depends(get_db),
) -> ApiResponse[list[PublicProductResponse]]:
    """
    Endpoint lấy sản phẩm liên quan:
    """
    # #1. Lấy danh sách sản phẩm liên quan từ service (dạng ORM Product)
    related_products = ProductService.get_related_products(
        db=db, product_id=id, limit=limit
    )

    # #2. Chuyển đổi danh sách ORM Product sang danh sách PublicProductResponse DTOs
    public_related = [PublicProductResponse.model_validate(p) for p in related_products]

    # #3. Trả về kết quả thành công
    return success_response(
        data=public_related,
        message="Lấy danh sách sản phẩm liên quan thành công",
    )
