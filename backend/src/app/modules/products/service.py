import logging
from datetime import UTC, datetime
from decimal import Decimal

from fastapi import UploadFile
from sqlalchemy import case, delete, func, select
from sqlalchemy.orm import Session, joinedload

from src.app.core.exceptions import (
    BadRequestException,
    NotFoundException,
)
from src.app.core.pagination import PaginatedResponse, PaginationParams, paginate_query
from src.app.modules.categories.model import Category
from src.app.modules.chat.vector_store import (
    delete_product_embeddings,
    safe_sync_product_embeddings,
)
from src.app.modules.flash_sales.model import (
    FlashSaleCampaign,
    FlashSaleItem,
    FlashSaleSlot,
)
from src.app.modules.flash_sales.schema import compute_slot_status
from src.app.modules.media.cloudinary_folders import PRODUCT
from src.app.modules.media.service import MediaService
from src.app.modules.orders.model import OrderDetail
from src.app.modules.products.model import Product
from src.app.modules.products.schema import (
    PriceOptionDTO,
    ProductCreate,
    ProductStockStatsResponse,
    ProductUpdate,
)

logger = logging.getLogger(__name__)

PRICE_OPTIONS_CONFIG: list[dict] = [
    {
        "key": "duoi-500k",
        "label": "Dưới 500.000đ",
        "min": Decimal(0),
        "max": Decimal(500000),
    },
    {
        "key": "500k-1trieu",
        "label": "500.000đ - 1.000.000đ",
        "min": Decimal(500000),
        "max": Decimal(1000000),
    },
    {
        "key": "1trieu-3trieu",
        "label": "1.000.000đ - 3.000.000đ",
        "min": Decimal(1000000),
        "max": Decimal(3000000),
    },
    {
        "key": "3trieu-5trieu",
        "label": "3.000.000đ - 5.000.000đ",
        "min": Decimal(3000000),
        "max": Decimal(5000000),
    },
    {
        "key": "tren-5trieu",
        "label": "Trên 5.000.000đ",
        "min": Decimal(5000000),
        "max": None,
    },
]


class ProductService:
    """
    Service xử lý nghiệp vụ sản phẩm (Products) cho cả Client và Admin.
    """

    # ==========================================================================
    # 1. PUBLIC APIS
    # ==========================================================================
    @staticmethod
    def get_public_products(
        db: Session,
        pagination: PaginationParams,
        category_slug: str | None = None,
        search: str | None = None,
        price_option: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        sort_by: str = "newest",
    ) -> PaginatedResponse[Product]:
        """
        Lọc và tìm kiếm danh sách sản phẩm nâng cao phía Client.
        """
        now = datetime.now(UTC)
        ranked_fs = (
            select(
                FlashSaleItem.product_id.label("product_id"),
                FlashSaleItem.flash_sale_item_id.label("flash_sale_item_id"),
                FlashSaleItem.flash_price.label("flash_price"),
                FlashSaleItem.flash_quantity.label("flash_quantity"),
                FlashSaleItem.flash_sold.label("flash_sold"),
                FlashSaleItem.limit_per_user.label("limit_per_user"),
                FlashSaleSlot.start_at.label("start_at"),
                FlashSaleSlot.end_at.label("end_at"),
                func.row_number()
                .over(
                    partition_by=FlashSaleItem.product_id,
                    order_by=(
                        FlashSaleSlot.start_at.asc(),
                        FlashSaleItem.flash_sale_item_id.asc(),
                    ),
                )
                .label("row_num"),
            )
            .join(FlashSaleSlot, FlashSaleItem.slot_id == FlashSaleSlot.slot_id)
            .join(
                FlashSaleCampaign,
                FlashSaleSlot.campaign_id == FlashSaleCampaign.campaign_id,
            )
            .join(Product, Product.product_id == FlashSaleItem.product_id)
            .where(
                FlashSaleItem.is_active.is_(True),
                FlashSaleSlot.is_active.is_(True),
                FlashSaleCampaign.is_active.is_(True),
                FlashSaleSlot.start_at <= now,
                FlashSaleSlot.end_at > now,
                FlashSaleItem.flash_sold < FlashSaleItem.flash_quantity,
                Product.quantity > 0,
                FlashSaleItem.flash_price < Product.price,
            )
            .subquery()
        )
        fs = select(ranked_fs).where(ranked_fs.c.row_num == 1).subquery()
        effective_price = func.coalesce(
            fs.c.flash_price, Product.sale_price, Product.price
        )
        query = (
            select(
                Product,
                fs.c.flash_sale_item_id,
                fs.c.flash_price,
                fs.c.flash_quantity,
                fs.c.flash_sold,
                fs.c.limit_per_user,
                fs.c.start_at,
                fs.c.end_at,
            )
            .outerjoin(fs, fs.c.product_id == Product.product_id)
            .options(joinedload(Product.category))
        )

        # Bước 2: Lọc theo danh mục nếu có category_slug
        if category_slug and category_slug.strip():
            query = query.join(
                Category, Product.category_id == Category.category_id
            ).where(Category.slug == category_slug.strip().lower())

        # Bước 3: Tìm kiếm từ khóa theo tên sản phẩm
        if search and search.strip():
            query = query.where(Product.product_name.ilike(f"%{search.strip()}%"))

        # Bước 4: Lọc theo dải giá (ưu tiên price_option, sau đó đến min_price/max_price)
        selected_option = next(
            (opt for opt in PRICE_OPTIONS_CONFIG if opt["key"] == price_option), None
        )

        if selected_option:
            if selected_option["min"] is not None:
                query = query.where(effective_price >= selected_option["min"])
            if selected_option["max"] is not None:
                query = query.where(effective_price <= selected_option["max"])
        else:
            if min_price is not None:
                query = query.where(effective_price >= min_price)
            if max_price is not None:
                query = query.where(effective_price <= max_price)

        # Bước 5: Sắp xếp kết quả theo tiêu chí sort_by
        if sort_by == "price_asc":
            query = query.order_by(effective_price.asc())
        elif sort_by == "price_desc":
            query = query.order_by(effective_price.desc())
        elif sort_by == "best_seller":
            query = query.order_by(Product.sold.desc())
        else:
            query = query.order_by(Product.product_id.desc())

        count = int(
            db.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
            or 0
        )
        rows = db.execute(
            query.offset(pagination.offset).limit(pagination.page_size)
        ).all()
        products: list[Product] = []
        for row in rows:
            product = row[0]
            product.effective_price = (
                row[2] if row[1] is not None else (product.sale_price or product.price)
            )
            product.flash_sale_summary = None
            if row[1] is not None:
                product.flash_sale_summary = {
                    "flash_sale_item_id": row[1],
                    "status": compute_slot_status(row[6], row[7], now).value,
                    "flash_price": row[2],
                    "remaining_quantity": max(0, row[3] - row[4]),
                    "flash_quantity": row[3],
                    "flash_sold": row[4],
                    "limit_per_user": row[5],
                }
            products.append(product)
        return PaginatedResponse[Product](
            items=products,
            total=count,
            page=pagination.page,
            page_size=pagination.page_size,
            total_pages=max(
                1, (count + pagination.page_size - 1) // pagination.page_size
            ),
        )

    @staticmethod
    def get_price_options() -> list[PriceOptionDTO]:
        """
        Trả về danh sách các dải giá cố định cho Client render bộ lọc nhanh.
        """
        return [
            PriceOptionDTO(
                key=opt["key"],
                label=opt["label"],
                min=opt["min"],
                max=opt["max"],
            )
            for opt in PRICE_OPTIONS_CONFIG
        ]

    @staticmethod
    def get_product_detail(db: Session, product_id: int) -> Product:
        """
        Tra cứu chi tiết một sản phẩm theo ID kèm thông tin danh mục cha.
        """
        # Bước 1: Query tìm sản phẩm với eager-load danh mục
        query = (
            select(Product)
            .options(joinedload(Product.category))
            .where(Product.product_id == product_id)
        )
        product = db.scalar(query)

        # Bước 2: Kiểm tra tồn tại, nếu không có ném 404 Not Found
        if not product:
            raise NotFoundException(
                resource="Sản phẩm",
                id_or_slug=product_id,
                message=f"Không tìm thấy sản phẩm với ID {product_id}",
            )

        return product

    @staticmethod
    def get_related_products(
        db: Session, product_id: int, limit: int = 4
    ) -> list[Product]:
        """
        Lấy danh sách các sản phẩm liên quan cùng danh mục (loại trừ chính sản phẩm đang xem).
        """
        # Bước 1: Lấy chi tiết sản phẩm hiện tại để biết category_id
        current_product = ProductService.get_product_detail(
            db=db, product_id=product_id
        )

        # Bước 2: Truy vấn các sản phẩm cùng danh mục khác
        query = (
            select(Product)
            .options(joinedload(Product.category))
            .where(
                Product.category_id == current_product.category_id,
                Product.product_id != product_id,
            )
            .order_by(Product.sold.desc(), Product.product_id.desc())
            .limit(limit)
        )

        return list(db.scalars(query).all())

    # ==========================================================================
    # 2. ADMIN APIS
    # ==========================================================================
    @staticmethod
    def get_admin_products(
        db: Session,
        pagination: PaginationParams,
        category_id: int | None = None,
        search: str | None = None,
        stock_status: str = "all",
        sort_by: str = "id_desc",
    ) -> PaginatedResponse[Product]:
        """
        Lấy danh sách sản phẩm quản trị kèm bộ lọc kho hàng và sắp xếp.
        """
        # Bước 1: Khởi tạo query và eager-load danh mục
        query = select(Product).options(joinedload(Product.category))

        # Bước 2: Áp dụng lọc theo category_id nếu có
        if category_id is not None:
            query = query.where(Product.category_id == category_id)

        # Bước 3: Áp dụng tìm kiếm theo tên sản phẩm
        if search and search.strip():
            query = query.where(Product.product_name.ilike(f"%{search.strip()}%"))

        # Bước 4: Áp dụng lọc theo trạng thái tồn kho (stock_status)
        if stock_status == "in_stock":
            query = query.where(Product.quantity > 5)
        elif stock_status == "low_stock":
            query = query.where(Product.quantity > 0, Product.quantity <= 5)
        elif stock_status == "out_of_stock":
            query = query.where(Product.quantity == 0)

        # Bước 5: Sắp xếp theo sort_by
        effective_price = func.coalesce(Product.sale_price, Product.price)
        if sort_by == "price_asc":
            query = query.order_by(effective_price.asc())
        elif sort_by == "price_desc":
            query = query.order_by(effective_price.desc())
        elif sort_by == "quantity_asc":
            query = query.order_by(Product.quantity.asc())
        elif sort_by == "quantity_desc":
            query = query.order_by(Product.quantity.desc())
        else:
            query = query.order_by(Product.product_id.desc())

        # Bước 6: Phân trang
        return paginate_query(db=db, query=query, pagination=pagination)

    @staticmethod
    def get_admin_stock_stats(db: Session) -> ProductStockStatsResponse:
        """
        Thống kê số lượng sản phẩm theo 3 ngưỡng tồn kho trên toàn bộ bảng products.
        """
        row = db.execute(
            select(
                func.count(Product.product_id).label("total_products"),
                func.coalesce(
                    func.sum(case((Product.quantity > 5, 1), else_=0)), 0
                ).label("in_stock"),
                func.coalesce(
                    func.sum(
                        case(
                            ((Product.quantity > 0) & (Product.quantity <= 5), 1),
                            else_=0,
                        )
                    ),
                    0,
                ).label("low_stock"),
                func.coalesce(
                    func.sum(case((Product.quantity == 0, 1), else_=0)), 0
                ).label("out_of_stock"),
            )
        ).one()

        return ProductStockStatsResponse(
            total_products=int(row.total_products or 0),
            in_stock=int(row.in_stock or 0),
            low_stock=int(row.low_stock or 0),
            out_of_stock=int(row.out_of_stock or 0),
        )

    @staticmethod
    async def create_product(
        db: Session,
        payload: ProductCreate,
        file: UploadFile | None = None,
    ) -> Product:
        """
        Thêm mới sản phẩm (Admin). Kiểm tra danh mục, tính % giảm giá tự động,
        và tải file ảnh trực tiếp lên Cloudinary (thay vì bắt buộc nhận URL từ FE).
        """
        # Bước 1: Kiểm tra category_id có tồn tại không
        category = db.scalar(
            select(Category).where(Category.category_id == payload.category_id)
        )
        if not category:
            raise NotFoundException(
                resource="Danh mục",
                id_or_slug=payload.category_id,
                message=f"Danh mục trực thuộc với ID {payload.category_id} không tồn tại",
            )

        # Bước 2: Kiểm tra ràng buộc giá khuyến mãi và tính % giảm giá
        sale_price = (
            payload.sale_price if payload.sale_price is not None else payload.price
        )
        if sale_price > payload.price:
            raise BadRequestException(
                message="Giá khuyến mãi (sale_price) không thể lớn hơn giá gốc (price)",
                error_code="INVALID_PRICE_RANGE",
            )

        discount_percent = 0
        if payload.price > 0 and sale_price < payload.price:
            discount_percent = int(
                round((1 - float(sale_price) / float(payload.price)) * 100)
            )

        # Bước 3: Tải ảnh trực tiếp lên Cloudinary nếu có file đính kèm
        image_src = payload.image_src
        image_public_id = payload.image_public_id
        if file is not None and file.filename:
            upload_res = await MediaService.upload_image(file=file, folder=PRODUCT)
            image_src = upload_res.get("url")
            image_public_id = upload_res.get("public_id")

        # Bước 4: Tạo thực thể Product và lưu DB
        product_data = payload.model_dump()
        product_data["quantity"] = 0
        product_data["sale_price"] = sale_price
        product_data["discount_percent"] = discount_percent
        product_data["image_src"] = image_src
        product_data["image_public_id"] = image_public_id

        new_product = Product(**product_data)
        db.add(new_product)
        db.commit()
        db.refresh(new_product)

        await safe_sync_product_embeddings(db=db, product_ids=[new_product.product_id])
        return new_product

    @staticmethod
    async def update_product(
        db: Session,
        product_id: int,
        payload: ProductUpdate,
        file: UploadFile | None = None,
    ) -> Product:
        """
        Cập nhật thông tin sản phẩm (Admin). Tự động cập nhật lại % giảm giá
        và dọn dẹp / tải ảnh mới lên Cloudinary (nếu có file đính kèm).
        """
        # Bước 1: Tìm sản phẩm cần cập nhật
        product = ProductService.get_product_detail(db=db, product_id=product_id)
        old_public_id = product.image_public_id

        # Bước 2: Kiểm tra category_id mới nếu có truyền
        if payload.category_id is not None:
            category = db.scalar(
                select(Category).where(Category.category_id == payload.category_id)
            )
            if not category:
                raise NotFoundException(
                    resource="Danh mục",
                    id_or_slug=payload.category_id,
                    message=f"Danh mục trực thuộc với ID {payload.category_id} không tồn tại",
                )
            product.category_id = payload.category_id

        # Bước 3: Cập nhật giá và tính lại discount_percent
        new_price = payload.price if payload.price is not None else product.price
        new_sale_price = (
            payload.sale_price if payload.sale_price is not None else product.sale_price
        )

        if payload.price is not None and new_price != product.price:
            now = datetime.now(UTC)
            conflict = db.execute(
                select(FlashSaleItem.flash_sale_item_id, FlashSaleItem.flash_price)
                .join(FlashSaleSlot, FlashSaleItem.slot_id == FlashSaleSlot.slot_id)
                .join(
                    FlashSaleCampaign,
                    FlashSaleSlot.campaign_id == FlashSaleCampaign.campaign_id,
                )
                .where(
                    FlashSaleItem.product_id == product_id,
                    FlashSaleItem.is_active.is_(True),
                    FlashSaleSlot.is_active.is_(True),
                    FlashSaleCampaign.is_active.is_(True),
                    FlashSaleSlot.end_at > now,
                    FlashSaleItem.flash_price >= new_price,
                )
            ).first()
            if conflict:
                raise BadRequestException(
                    message=f"Giá niêm yết mới không thể thấp hơn hoặc bằng giá Flash Sale của item #{conflict[0]} ({conflict[1]}đ)",
                    error_code="PRODUCT_PRICE_CONFLICTS_WITH_FLASH_SALE",
                )

        if new_sale_price is not None and new_price is not None:
            if new_sale_price > new_price:
                raise BadRequestException(
                    message="Giá khuyến mãi (sale_price) không thể lớn hơn giá gốc (price)",
                    error_code="INVALID_PRICE_RANGE",
                )
            if new_price > 0 and new_sale_price < new_price:
                product.discount_percent = int(
                    round((1 - float(new_sale_price) / float(new_price)) * 100)
                )
            else:
                product.discount_percent = 0

        # Bước 4: Tải ảnh mới lên Cloudinary nếu có file đính kèm và xóa ảnh cũ
        if file is not None and file.filename:
            upload_res = await MediaService.upload_image(file=file, folder=PRODUCT)
            new_image_src = upload_res.get("url")
            new_image_public_id = upload_res.get("public_id")

            if old_public_id:
                try:
                    await MediaService.delete_image(old_public_id)
                except Exception as exc:
                    logger.warning(
                        "Không thể xóa ảnh cũ trên Cloudinary (public_id: %s): %s",
                        old_public_id,
                        exc,
                    )

            product.image_src = new_image_src
            product.image_public_id = new_image_public_id
        elif (
            payload.image_public_id is not None
            and old_public_id
            and payload.image_public_id != old_public_id
        ):
            try:
                await MediaService.delete_image(old_public_id)
            except Exception as exc:
                logger.warning(
                    "Không thể xóa ảnh cũ trên Cloudinary (public_id: %s): %s",
                    old_public_id,
                    exc,
                )

        # Bước 5: Cập nhật các trường dữ liệu khác vào thực thể Product
        exclude_fields = {"category_id"}
        if file and file.filename:
            exclude_fields.update({"image_src", "image_public_id"})

        update_data = payload.model_dump(exclude_unset=True, exclude=exclude_fields)
        for key, value in update_data.items():
            setattr(product, key, value)

        db.commit()
        db.refresh(product)

        await safe_sync_product_embeddings(db=db, product_ids=[product.product_id])
        return product

    @staticmethod
    async def delete_product(db: Session, product_id: int) -> None:
        """
        Xóa đơn lẻ sản phẩm. Kiểm tra ràng buộc lịch sử đơn hàng trước khi xóa
        và tự động dọn dẹp ảnh sản phẩm trên Cloudinary.
        """
        # Bước 1: Tra cứu sản phẩm
        product = ProductService.get_product_detail(db=db, product_id=product_id)
        image_public_id = product.image_public_id

        # Bước 2: Kiểm tra ràng buộc khóa ngoại với bảng order_details
        order_count: int = (
            db.scalar(
                select(func.count(OrderDetail.order_detail_id)).where(
                    OrderDetail.product_id == product_id
                )
            )
            or 0
        )
        if order_count > 0:
            raise BadRequestException(
                message=f"Không thể xóa sản phẩm '{product.product_name}' vì đã có trong {order_count} chi tiết đơn hàng lịch sử",
                error_code="PRODUCT_IN_ORDERS",
            )

        # Bước 3: Xóa embedding liên quan và xóa sản phẩm khỏi database
        delete_product_embeddings(db=db, product_ids=[product_id])
        db.delete(product)
        db.commit()

        # Bước 4: Dọn dẹp ảnh sản phẩm trên Cloudinary nếu có image_public_id
        if image_public_id:
            try:
                await MediaService.delete_image(image_public_id)
            except Exception as exc:
                logger.warning(
                    "Không thể dọn dẹp ảnh trên Cloudinary khi xóa sản phẩm %s (public_id: %s): %s",
                    product_id,
                    image_public_id,
                    exc,
                )

    @staticmethod
    async def bulk_delete_products(db: Session, product_ids: list[int]) -> int:
        """
        Xóa hàng loạt sản phẩm trong 1 Database Transaction duy nhất
        và dọn dẹp toàn bộ ảnh trên Cloudinary của các sản phẩm đã xóa.
        """
        # Bước 1: Lấy danh sách sản phẩm theo danh sách ID
        products = list(
            db.scalars(select(Product).where(Product.product_id.in_(product_ids))).all()
        )
        if not products:
            raise NotFoundException(
                resource="Sản phẩm",
                id_or_slug=product_ids,
                message="Không tìm thấy sản phẩm nào trong danh sách yêu cầu xóa",
            )

        # Bước 2: Kiểm tra xem có sản phẩm nào đã từng nằm trong đơn hàng không
        order_details_exist = list(
            db.scalars(
                select(OrderDetail.product_id).where(
                    OrderDetail.product_id.in_(product_ids)
                )
            ).all()
        )
        if order_details_exist:
            unique_ids = list(set(order_details_exist))
            raise BadRequestException(
                message=f"Không thể xóa hàng loạt vì các sản phẩm có ID {unique_ids} đã tồn tại trong lịch sử đơn hàng",
                error_code="PRODUCT_IN_ORDERS",
            )

        # Bước 3: Gom danh sách image_public_id cần dọn dẹp trên Cloudinary
        public_ids_to_delete = [
            p.image_public_id for p in products if p.image_public_id
        ]

        # Bước 4: Thực thi xóa embedding liên quan và xóa hàng loạt sản phẩm trong database
        target_ids = [p.product_id for p in products]
        deleted_count = len(products)
        delete_product_embeddings(db=db, product_ids=target_ids)
        db.execute(delete(Product).where(Product.product_id.in_(target_ids)))
        db.commit()

        # Bước 5: Dọn dẹp các ảnh tương ứng trên Cloudinary
        for public_id in public_ids_to_delete:
            try:
                await MediaService.delete_image(public_id)
            except Exception as exc:
                logger.warning(
                    "Không thể dọn dẹp ảnh trên Cloudinary (public_id: %s): %s",
                    public_id,
                    exc,
                )

        return deleted_count
