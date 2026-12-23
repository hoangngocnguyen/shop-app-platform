import asyncio
from decimal import Decimal
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import pytest
from fastapi import FastAPI, UploadFile
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from src.app.core.database import Base, get_db
from src.app.core.deps import (
    get_current_user,
    get_current_user_id,
    get_optional_current_user,
)
from src.app.core.exceptions import (
    BadRequestException,
    DuplicateException,
    ForbiddenException,
    register_exception_handlers,
)
from src.app.modules.categories.model import Category
from src.app.modules.flash_sales.model import FlashSaleItem  # noqa: F401
from src.app.modules.locations.model import Province, Ward  # noqa: F401
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.orders.routers.admin_order_router import admin_order_router
from src.app.modules.products.model import Product
from src.app.modules.reviews.model import Review
from src.app.modules.reviews.my_order_item_service import MyOrderItemReviewService
from src.app.modules.reviews.router import router as reviews_router
from src.app.modules.reviews.schema import (
    CreateReviewRequest,
    MyOrderItemReviewState,
    ReviewStatus,
    UpdateReviewRequest,
)
from src.app.modules.reviews.service import ReviewService
from src.app.modules.roles.model import Role
from src.app.modules.shipping_addresses.model import ShippingAddress  # noqa: F401
from src.app.modules.users.model import User


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def _seed_base_data(db: Session):
    user_role = Role(id=1, code="USER", name="Customer")
    admin_role = Role(id=2, code="ADMIN", name="Admin")
    staff_role = Role(id=3, code="STAFF", name="Staff")
    db.add_all([user_role, admin_role, staff_role])

    customer = User(
        user_id=uuid4(),
        name="Nguyễn Văn A",
        username="nguyenvana",
        email="vana@example.com",
        role_id=1,
    )
    other_user = User(
        user_id=uuid4(),
        name="Trần Thị B",
        username="tranthib",
        email="thib@example.com",
        role_id=1,
    )
    admin_user = User(
        user_id=uuid4(),
        name="Admin Shop",
        username="adminshop",
        email="admin@example.com",
        role_id=2,
    )
    db.add_all([customer, other_user, admin_user])

    category = Category(category_id=1, category_name="Điện tử", slug="dien-tu")
    db.add(category)
    db.flush()

    product = Product(
        product_id=10,
        product_name="Tai nghe Bluetooth",
        price=Decimal("500000.00"),
        quantity=20,
        sold=5,
        category_id=1,
    )
    db.add(product)
    db.flush()

    completed_order = Order(
        order_id="ORD-COMP-001",
        user_id=customer.user_id,
        status="COMPLETED",
        total=Decimal("500000.00"),
        shipping_recipient_name="Nguyễn Văn A",
        shipping_phone="0901234567",
        shipping_province_code="79",
        shipping_province_name="TP.HCM",
        shipping_ward_code="001",
        shipping_ward_name="Phường 1",
        shipping_address_line="123 Lê Lợi",
    )
    pending_order = Order(
        order_id="ORD-PEND-002",
        user_id=customer.user_id,
        status="PENDING",
        total=Decimal("500000.00"),
        shipping_recipient_name="Nguyễn Văn A",
        shipping_phone="0901234567",
        shipping_province_code="79",
        shipping_province_name="TP.HCM",
        shipping_ward_code="001",
        shipping_ward_name="Phường 1",
        shipping_address_line="123 Lê Lợi",
    )
    db.add_all([completed_order, pending_order])
    db.flush()

    completed_item = OrderDetail(
        order_detail_id=101,
        order_id=completed_order.order_id,
        product_id=product.product_id,
        quantity=1,
        price=Decimal("500000.00"),
    )
    pending_item = OrderDetail(
        order_detail_id=102,
        order_id=pending_order.order_id,
        product_id=product.product_id,
        quantity=1,
        price=Decimal("500000.00"),
    )
    db.add_all([completed_item, pending_item])
    db.commit()

    return SimpleNamespace(
        customer=customer,
        other_user=other_user,
        admin_user=admin_user,
        product=product,
        completed_order=completed_order,
        completed_item=completed_item,
        pending_item=pending_item,
    )


def _make_upload_file(
    filename: str = "photo.jpg",
    content: bytes = b"fake-image-bytes",
    content_type: str = "image/jpeg",
):
    return UploadFile(
        filename=filename, file=BytesIO(content), headers={"content-type": content_type}
    )


def test_create_review_success_and_recalculate_rating(db_session: Session):
    data = _seed_base_data(db_session)

    with patch(
        "src.app.modules.reviews.service.MediaService.upload_image",
        new=AsyncMock(
            return_value={
                "url": "https://res.cloudinary.com/demo/image/upload/v1/shop-app-platform/reviews/test.jpg"
            }
        ),
    ):
        review = asyncio.run(
            ReviewService.create_review(
                db=db_session,
                user_id=data.customer.user_id,
                payload=CreateReviewRequest(
                    order_item_id=data.completed_item.order_detail_id,
                    rating=5,
                    comment="Sản phẩm rất tốt!",
                ),
                images=[_make_upload_file()],
            )
        )

    assert review.review_id is not None
    assert review.product_id == data.product.product_id
    assert review.rating == 5
    assert review.status == ReviewStatus.VISIBLE.value
    assert len(review.images or []) == 1

    db_session.refresh(data.product)
    assert data.product.rating == Decimal("5.00")


def test_create_review_validations(db_session: Session):
    data = _seed_base_data(db_session)

    # 1. Order PENDING không được đánh giá
    with pytest.raises(BadRequestException):
        asyncio.run(
            ReviewService.create_review(
                db=db_session,
                user_id=data.customer.user_id,
                payload=CreateReviewRequest(
                    order_item_id=data.pending_item.order_detail_id, rating=4
                ),
            )
        )

    # 2. Người khác không được đánh giá
    with pytest.raises(ForbiddenException):
        asyncio.run(
            ReviewService.create_review(
                db=db_session,
                user_id=data.other_user.user_id,
                payload=CreateReviewRequest(
                    order_item_id=data.completed_item.order_detail_id, rating=4
                ),
            )
        )

    # 3. Từ khóa vi phạm bị từ chối
    with pytest.raises(BadRequestException):
        asyncio.run(
            ReviewService.create_review(
                db=db_session,
                user_id=data.customer.user_id,
                payload=CreateReviewRequest(
                    order_item_id=data.completed_item.order_detail_id,
                    rating=1,
                    comment="Shop lừa đảo quá tệ",
                ),
            )
        )

    # 4. Đánh giá 2 lần cho cùng OrderItem bị chặn
    asyncio.run(
        ReviewService.create_review(
            db=db_session,
            user_id=data.customer.user_id,
            payload=CreateReviewRequest(
                order_item_id=data.completed_item.order_detail_id, rating=5
            ),
        )
    )
    with pytest.raises(DuplicateException):
        asyncio.run(
            ReviewService.create_review(
                db=db_session,
                user_id=data.customer.user_id,
                payload=CreateReviewRequest(
                    order_item_id=data.completed_item.order_detail_id, rating=3
                ),
            )
        )


def test_update_review_once_and_cleanup_old_images(db_session: Session):
    data = _seed_base_data(db_session)
    old_url = "https://res.cloudinary.com/demo/image/upload/v1/shop-app-platform/reviews/old.jpg"
    new_url = "https://res.cloudinary.com/demo/image/upload/v1/shop-app-platform/reviews/new.jpg"

    with patch(
        "src.app.modules.reviews.service.MediaService.upload_image",
        new=AsyncMock(return_value={"url": old_url}),
    ):
        review = asyncio.run(
            ReviewService.create_review(
                db=db_session,
                user_id=data.customer.user_id,
                payload=CreateReviewRequest(
                    order_item_id=data.completed_item.order_detail_id, rating=4
                ),
                images=[_make_upload_file("old.jpg")],
            )
        )

    mock_delete = AsyncMock(return_value={"message": "Xóa thành công"})
    with (
        patch(
            "src.app.modules.reviews.service.MediaService.upload_image",
            new=AsyncMock(return_value={"url": new_url}),
        ),
        patch(
            "src.app.modules.reviews.service.MediaService.delete_image", new=mock_delete
        ),
    ):
        updated = asyncio.run(
            ReviewService.update_review(
                db=db_session,
                review_id=review.review_id,
                user_id=data.customer.user_id,
                payload=UpdateReviewRequest(
                    rating=5, comment="Đã sửa lại", keep_image_urls=[]
                ),
                new_images=[_make_upload_file("new.jpg")],
            )
        )

    assert updated.rating == 5
    assert updated.edit_count == 1
    assert updated.images == [new_url]
    mock_delete.assert_awaited_once_with(public_id="shop-app-platform/reviews/old")

    # Sửa lần 2 phải bị chặn
    with pytest.raises(BadRequestException):
        asyncio.run(
            ReviewService.update_review(
                db=db_session,
                review_id=review.review_id,
                user_id=data.customer.user_id,
                payload=UpdateReviewRequest(rating=2),
            )
        )


def test_rbac_product_reviews_and_admin_order_reviews_endpoints(db_session: Session):
    data = _seed_base_data(db_session)
    review = Review(
        order_item_id=data.completed_item.order_detail_id,
        product_id=data.product.product_id,
        user_id=data.customer.user_id,
        rating=2,
        comment="Cần kiểm tra lại",
        images=[],
        status=ReviewStatus.HIDDEN.value,
    )
    db_session.add(review)
    db_session.commit()

    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(reviews_router, prefix="/api/v1")
    app.include_router(admin_order_router, prefix="/api/v1")

    current_actor = {"user": None}

    def override_get_db():
        yield db_session

    def override_optional_user():
        return current_actor["user"]

    def override_current_user():
        return current_actor["user"]

    def override_current_user_id():
        return current_actor["user"].user_id

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_optional_current_user] = override_optional_user
    app.dependency_overrides[get_current_user] = override_current_user
    app.dependency_overrides[get_current_user_id] = override_current_user_id

    client = TestClient(app)

    # 1. Khách xem đánh giá dưới sản phẩm: không thấy review HIDDEN
    resp_guest = client.get(f"/api/v1/products/{data.product.product_id}/reviews")
    assert resp_guest.status_code == 200
    assert resp_guest.json()["data"]["total_elements"] == 0

    # 2. Admin xem đánh giá dưới sản phẩm: thấy cả HIDDEN + user_id + order_id + status
    current_actor["user"] = data.admin_user
    resp_admin = client.get(f"/api/v1/products/{data.product.product_id}/reviews")
    assert resp_admin.status_code == 200
    items = resp_admin.json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["user_id"] == str(data.customer.user_id)
    assert items[0]["order_id"] == data.completed_order.order_id
    assert items[0]["status"] == "HIDDEN"

    # 3. Admin xem đánh giá gắn trong đơn hàng
    resp_order = client.get(
        f"/api/v1/admin/orders/{data.completed_order.order_id}/reviews"
    )
    assert resp_order.status_code == 200
    order_items = resp_order.json()["data"]["items"]
    assert len(order_items) == 1
    assert order_items[0]["review"]["review_id"] == review.review_id

    # 4. Admin bật VISIBLE lại -> rating sản phẩm cập nhật thành 2.00
    resp_status = client.patch(
        f"/api/v1/reviews/{review.review_id}/status",
        json={"status": "VISIBLE"},
    )
    assert resp_status.status_code == 200
    assert resp_status.json()["data"]["status"] == "VISIBLE"
    db_session.refresh(data.product)
    assert data.product.rating == Decimal("2.00")

    # 5. Xóa đánh giá -> 204 No Content & rating sản phẩm về 0.00
    resp_del = client.delete(f"/api/v1/reviews/{review.review_id}")
    assert resp_del.status_code == 204
    db_session.refresh(data.product)
    assert data.product.rating == Decimal("0.00")


def test_my_order_item_review_service_list_items(db_session: Session):
    data = _seed_base_data(db_session)

    # Thêm 1 item đã mua (COMPLETED) với sản phẩm không tồn tại để kiểm tra fallback tên & ảnh
    pending_deleted_product_item = OrderDetail(
        order_detail_id=103,
        order_id=data.completed_order.order_id,
        product_id=9999,
        quantity=2,
        price=Decimal("250000.00"),
    )
    db_session.add(pending_deleted_product_item)

    # Đánh giá completed_item (101) để có đủ cả PENDING lẫn REVIEWED
    review = Review(
        order_item_id=data.completed_item.order_detail_id,
        product_id=data.product.product_id,
        user_id=data.customer.user_id,
        rating=5,
        comment="Rất đáng tiền",
        images=[],
        status=ReviewStatus.VISIBLE.value,
    )
    db_session.add(review)
    db_session.commit()

    # 1. Tab PENDING: chỉ thấy item 103 (không thấy item 102 thuộc đơn PENDING và item 101 đã đánh giá)
    res_pending = MyOrderItemReviewService.list_items(
        db=db_session,
        user_id=data.customer.user_id,
        state=MyOrderItemReviewState.PENDING,
        page=1,
        page_size=10,
    )
    assert res_pending.state == MyOrderItemReviewState.PENDING
    assert res_pending.pending_count == 1
    assert res_pending.reviewed_count == 1
    assert res_pending.my_review_count == 1
    assert res_pending.total_elements == 1
    assert res_pending.total_pages == 1
    assert len(res_pending.items) == 1
    assert res_pending.items[0].order_item_id == 103
    assert res_pending.items[0].product_name == "Sản phẩm #9999"
    assert res_pending.items[0].product_image is None
    assert res_pending.items[0].unit_price == Decimal("250000.00")
    assert res_pending.items[0].review is None

    # 2. Tab REVIEWED: chỉ thấy item 101 kèm thông tin review
    res_reviewed = MyOrderItemReviewService.list_items(
        db=db_session,
        user_id=data.customer.user_id,
        state=MyOrderItemReviewState.REVIEWED,
        page=1,
        page_size=10,
    )
    assert res_reviewed.state == MyOrderItemReviewState.REVIEWED
    assert res_reviewed.total_elements == 1
    assert len(res_reviewed.items) == 1
    assert res_reviewed.items[0].order_item_id == 101
    assert res_reviewed.items[0].product_name == "Tai nghe Bluetooth"
    assert res_reviewed.items[0].review is not None
    assert res_reviewed.items[0].review.review_id == review.review_id

    # 3. User khác không có đơn COMPLETED nào -> danh sách rỗng, total_pages tối thiểu bằng 1
    res_other = MyOrderItemReviewService.list_items(
        db=db_session,
        user_id=data.other_user.user_id,
        state=MyOrderItemReviewState.PENDING,
        page=1,
        page_size=10,
    )
    assert res_other.pending_count == 0
    assert res_other.reviewed_count == 0
    assert res_other.my_review_count == 0
    assert res_other.total_elements == 0
    assert res_other.total_pages == 1
    assert res_other.items == []


def test_review_query_service_and_router_edge_cases(db_session):
    from src.app.core.exceptions import NotFoundException
    from src.app.modules.reviews.query_service import ReviewQueryService
    from src.app.modules.reviews.router import _is_privileged_user
    from src.app.modules.reviews.schema import ReviewQueryParams

    data = _seed_base_data(db_session)

    # _is_privileged_user branches
    assert _is_privileged_user(None) is False
    assert _is_privileged_user(SimpleNamespace(role=None)) is False
    assert _is_privileged_user(data.customer) is False
    assert _is_privileged_user(data.admin_user) is True

    # get_product_reviews: 404 & empty reviews
    with pytest.raises(NotFoundException):
        ReviewQueryService.get_product_reviews(db_session, 99999, ReviewQueryParams())

    empty_res = ReviewQueryService.get_product_reviews(
        db_session, data.product.product_id, ReviewQueryParams()
    )
    assert empty_res.total_reviews == 0
    assert empty_res.average_rating == 0.0

    # Seed 1 HIDDEN review with images and 1 VISIBLE review
    r_vis = Review(
        product_id=data.product.product_id,
        user_id=data.customer.user_id,
        order_item_id=data.completed_item.order_detail_id,
        rating=5,
        comment="Tuyệt vời",
        images=["https://cdn.example.com/1.jpg"],
        status=ReviewStatus.VISIBLE.value,
        edit_count=0,
    )
    extra_detail = OrderDetail(
        order_detail_id=202,
        order_id=data.completed_order.order_id,
        product_id=data.product.product_id,
        quantity=1,
        price=Decimal("500000.00"),
    )
    db_session.add(extra_detail)
    db_session.flush()
    r_hid = Review(
        product_id=data.product.product_id,
        user_id=data.customer.user_id,
        order_item_id=202,
        rating=2,
        comment="Ẩn",
        images=[],
        status=ReviewStatus.HIDDEN.value,
        edit_count=1,
    )
    db_session.add_all([r_vis, r_hid])
    db_session.commit()

    # Privileged filter by status=HIDDEN, rating=2
    priv_res = ReviewQueryService.get_product_reviews(
        db_session,
        data.product.product_id,
        ReviewQueryParams(status=ReviewStatus.HIDDEN, rating=2),
        is_privileged=True,
        current_user_id=data.admin_user.user_id,
    )
    assert priv_res.total_elements == 1
    assert priv_res.items[0].status == ReviewStatus.HIDDEN

    # Non-privileged filter by has_images=True
    img_res = ReviewQueryService.get_product_reviews(
        db_session,
        data.product.product_id,
        ReviewQueryParams(has_images=True),
        is_privileged=False,
        current_user_id=data.customer.user_id,
    )
    assert img_res.total_elements == 1
    assert img_res.items[0].is_owner is True
    assert img_res.items[0].can_edit is True

    # get_order_item_review: 404, Forbidden, None
    with pytest.raises(NotFoundException):
        ReviewQueryService.get_order_item_review(db_session, data.customer.user_id, 99999)

    with pytest.raises(ForbiddenException):
        ReviewQueryService.get_order_item_review(
            db_session, data.other_user.user_id, data.completed_item.order_detail_id
        )

    unreviewed_detail = OrderDetail(
        order_detail_id=203,
        order_id=data.completed_order.order_id,
        product_id=data.product.product_id,
        quantity=1,
        price=Decimal("500000.00"),
    )
    db_session.add(unreviewed_detail)
    db_session.commit()
    assert (
        ReviewQueryService.get_order_item_review(
            db_session, data.customer.user_id, 203
        )
        is None
    )

    # get_order_reviews: 404 & valid order
    with pytest.raises(NotFoundException):
        ReviewQueryService.get_order_reviews(db_session, "NON-EXISTENT")

    order_reviews = ReviewQueryService.get_order_reviews(
        db_session, data.completed_order.order_id
    )
    assert len(order_reviews.items) == 3

    # check_product_review_eligibility: None, eligible, ineligible
    assert (
        ReviewQueryService.check_product_review_eligibility(
            db_session, data.product.product_id, None
        ).can_review
        is False
    )
    elig = ReviewQueryService.check_product_review_eligibility(
        db_session, data.product.product_id, data.customer.user_id
    )
    assert elig.can_review is True
    assert elig.order_item_id == 203

    assert (
        ReviewQueryService.check_product_review_eligibility(
            db_session, data.product.product_id, data.other_user.user_id
        ).can_review
        is False
    )

    # Router endpoints via TestClient
    mini_app = FastAPI()
    mini_app.include_router(reviews_router, prefix="/api/v1")
    register_exception_handlers(mini_app)

    mini_app.dependency_overrides[get_db] = lambda: db_session
    mini_app.dependency_overrides[get_current_user] = lambda: data.customer
    mini_app.dependency_overrides[get_current_user_id] = lambda: data.customer.user_id
    mini_app.dependency_overrides[get_optional_current_user] = lambda: data.customer

    client = TestClient(mini_app)

    assert client.get("/api/v1/reviews/my-order-items").status_code == 200
    assert (
        client.get(
            f"/api/v1/products/{data.product.product_id}/review-eligibility"
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/v1/order-items/{data.completed_item.order_detail_id}/review"
        ).status_code
        == 200
    )

    with (
        patch("src.app.modules.reviews.service.MediaService.upload_image", new=AsyncMock()),
        patch("src.app.modules.reviews.service.MediaService.delete_image", new=AsyncMock()),
    ):
        patch_res = client.patch(
            f"/api/v1/reviews/{r_vis.review_id}",
            data={"rating": "4", "comment": "Đã sửa"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["data"]["rating"] == 4

        del_res = client.delete(f"/api/v1/reviews/{r_vis.review_id}")
        assert del_res.status_code == 204
