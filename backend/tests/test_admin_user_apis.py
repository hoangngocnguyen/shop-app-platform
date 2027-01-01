"""
Bộ kiểm thử toàn diện cho module Admin User Management (src/app/modules/admin/users).
Sử dụng SQLite in-memory để kiểm thử độc lập, không phụ thuộc CSDL bên ngoài.
Bao gồm:
1. GET /api/v1/admin/users (Danh sách, phân trang, tìm kiếm, lọc theo vai trò & trạng thái, sắp xếp)
2. GET /api/v1/admin/users/stats (Thống kê số lượng người dùng theo vai trò & trạng thái)
3. GET /api/v1/admin/users/{userId} (Chi tiết người dùng & trường hợp 404)
4. PATCH /api/v1/admin/users/{userId}/block (Khóa có lý do, mở khóa, validation)
5. PATCH /api/v1/admin/users/{userId}/role (Cập nhật vai trò hệ thống)
6. DELETE /api/v1/admin/users/{userId} (Xóa thành công & chặn xóa khi có đơn hàng liên kết)
7. Phân quyền RBAC (Chỉ ADMIN được phép truy cập, role khác bị 403 Forbidden).
"""

import os
import sys
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from src.app.core.database import Base, get_db
from src.app.core.deps import get_current_user
from src.app.main import app
from src.app.modules.categories.model import Category
from src.app.modules.emails.dependencies import get_email_sender
from src.app.modules.locations.model import Province, Ward
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.products.model import Product
from src.app.modules.roles.model import Role
from src.app.modules.shipping_addresses.model import ShippingAddress
from src.app.modules.users.model import User

TEST_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=test_engine
)


@pytest.fixture(scope="function")
def db_session():
    """Khởi tạo schema và seed dữ liệu mẫu cho mỗi test case."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()

    # 1. Seed Roles
    admin_role = Role(id=1, code="ADMIN", name="Quản trị viên")
    customer_role = Role(id=2, code="CUSTOMER", name="Khách hàng")
    staff_role = Role(id=3, code="STAFF", name="Nhân viên")
    shipper_role = Role(id=4, code="SHIPPER", name="Nhân viên giao hàng")
    session.add_all([admin_role, customer_role, staff_role, shipper_role])
    session.commit()

    # 2. Seed Users
    admin_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="admin_test",
        email="admin@shopapp.vn",
        name="Admin User",
        role_id=1,
        is_blocked=False,
    )
    cust_free = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="cust_free",
        email="free@shopapp.vn",
        name="Customer Free",
        phone="0911222333",
        role_id=2,
        is_blocked=False,
    )
    cust_with_order = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="cust_order",
        email="hasorder@shopapp.vn",
        name="Customer Order",
        phone="0988777666",
        role_id=2,
        is_blocked=False,
    )
    cust_blocked = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="cust_blocked",
        email="blocked@shopapp.vn",
        name="Customer Blocked",
        role_id=2,
        is_blocked=True,
    )
    shipper_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="shipper_test",
        email="shipper@shopapp.vn",
        name="Shipper User",
        role_id=4,
        is_blocked=False,
    )
    session.add_all([admin_user, cust_free, cust_with_order, cust_blocked, shipper_user])
    session.commit()

    # 3. Seed Order cho cust_with_order để test ràng buộc toàn vẹn khi xóa
    sample_order = Order(
        order_id="OD_TEST_USER_ORDER_01",
        user_id=cust_with_order.user_id,
        order_date=datetime.now(UTC),
        status="COMPLETED",
        total=Decimal("500000.00"),
        shipping_recipient_name="Customer Order",
        shipping_phone="0988777666",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="001",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="123 Lê Lợi, Q1",
        payment_method="COD",
        payment_status="PAID",
    )
    session.add(sample_order)
    session.commit()

    yield session

    session.close()
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture(scope="function")
def admin_client(db_session):
    def override_get_db():
        yield db_session

    admin_user = (
        db_session.query(User).filter(User.username == "admin_test").first()
    )

    def override_get_current_user():
        return admin_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def customer_client(db_session):
    def override_get_db():
        yield db_session

    customer = (
        db_session.query(User).filter(User.username == "cust_free").first()
    )

    def override_get_current_user():
        return customer

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


# ==============================================================================
# TEST CASES
# ==============================================================================


def test_01_get_users_paginated(admin_client):
    """Kiểm tra API lấy danh sách người dùng phân trang."""
    response = admin_client.get("/api/v1/admin/users?page=0&page_size=10")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "data" in data
    assert data["data"]["total"] >= 4
    assert len(data["data"]["content"]) >= 4


def test_02_get_users_search(admin_client):
    """Kiểm tra tìm kiếm người dùng theo email hoặc số điện thoại."""
    response = admin_client.get("/api/v1/admin/users?search=free@shopapp.vn")
    assert response.status_code == 200
    items = response.json()["data"]["content"]
    assert len(items) == 1
    assert items[0]["email"] == "free@shopapp.vn"


def test_03_get_users_filter_role_and_status(admin_client):
    """Kiểm tra lọc người dùng theo Role và Status."""
    # Lọc vai trò ADMIN
    res_admin = admin_client.get("/api/v1/admin/users?role=ADMIN")
    assert res_admin.status_code == 200
    items_admin = res_admin.json()["data"]["content"]
    assert all(u["role"] == "ADMIN" for u in items_admin)

    res_shipper = admin_client.get("/api/v1/admin/users?role=SHIPPER")
    assert res_shipper.status_code == 200
    items_shipper = res_shipper.json()["data"]["content"]
    assert len(items_shipper) == 1
    assert items_shipper[0]["role"] == "SHIPPER"

    # Lọc trạng thái BLOCKED
    res_blocked = admin_client.get("/api/v1/admin/users?status=BLOCKED")
    assert res_blocked.status_code == 200
    items_blocked = res_blocked.json()["data"]["content"]
    assert len(items_blocked) == 1
    assert items_blocked[0]["status"] == "BLOCKED"


def test_04_get_user_stats(admin_client):
    """Kiểm tra API số liệu thống kê người dùng."""
    response = admin_client.get("/api/v1/admin/users/stats")
    assert response.status_code == 200
    stats = response.json()["data"]
    assert stats["total"] >= 4
    assert stats["customers"] >= 3
    assert stats["admins"] >= 1
    assert stats["shippers"] == 1
    assert stats["blocked"] >= 1


def test_fixed_admin_user_routes_are_not_captured_by_dynamic_route(admin_client):
    shippers = admin_client.get("/api/v1/admin/users/shippers")
    assert shippers.status_code == 200
    assert shippers.json()["data"][0]["role"] == "SHIPPER"

    pending = admin_client.get("/api/v1/admin/users/areas/pending")
    assert pending.status_code == 200
    assert isinstance(pending.json()["data"], list)


def test_05_get_user_by_id(admin_client, db_session):
    """Kiểm tra lấy chi tiết người dùng và trường hợp 404."""
    user = db_session.query(User).filter(User.username == "cust_free").first()
    res = admin_client.get(f"/api/v1/admin/users/{user.user_id}")
    assert res.status_code == 200
    assert res.json()["data"]["email"] == "free@shopapp.vn"

    # 404 Not Found
    res_404 = admin_client.get(f"/api/v1/admin/users/{uuid.uuid4()}")
    assert res_404.status_code == 404


def test_06_block_and_unblock_user(admin_client, db_session):
    """Kiểm tra chức năng khóa và mở khóa tài khoản người dùng."""
    user = db_session.query(User).filter(User.username == "cust_free").first()

    # Khóa nhưng không gửi lý do -> 422 Unprocessable Entity
    bad_req = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/block",
        json={"isBlocked": True, "reason": ""},
    )
    assert bad_req.status_code == 422

    # Khóa hợp lệ kèm lý do
    block_res = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/block",
        json={"isBlocked": True, "reason": "Gian lận voucher khuyến mãi"},
    )
    assert block_res.status_code == 200
    assert block_res.json()["data"]["status"] == "BLOCKED"

    # Mở khóa tài khoản
    unblock_res = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/block",
        json={"isBlocked": False},
    )
    assert unblock_res.status_code == 200
    assert unblock_res.json()["data"]["status"] == "ACTIVE"


def test_07_update_user_role(admin_client, db_session):
    """Kiểm tra cập nhật vai trò người dùng thành SHIPPER."""
    user = db_session.query(User).filter(User.username == "cust_free").first()
    res = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/role",
        json={"role": "SHIPPER"},
    )
    assert res.status_code == 200
    assert res.json()["data"]["role"] == "SHIPPER"


def test_08_delete_user_constraints(admin_client, db_session):
    """Kiểm tra xóa người dùng: không được xóa user đã có đơn hàng; xóa thành công user chưa có đơn."""
    user_with_order = (
        db_session.query(User).filter(User.username == "cust_order").first()
    )
    # Thử xóa user đã có đơn hàng -> 409 Conflict
    conflict_res = admin_client.delete(f"/api/v1/admin/users/{user_with_order.user_id}")
    assert conflict_res.status_code == 409

    # Xóa user chưa có đơn hàng -> 200 OK
    user_free = (
        db_session.query(User).filter(User.username == "cust_free").first()
    )
    delete_res = admin_client.delete(f"/api/v1/admin/users/{user_free.user_id}")
    assert delete_res.status_code == 200

    # Lấy lại user vừa xóa -> 404
    get_res = admin_client.get(f"/api/v1/admin/users/{user_free.user_id}")
    assert get_res.status_code == 404


def test_09_rbac_protection(customer_client):
    """Kiểm tra bảo mật RBAC: Khách hàng thông thường gọi API Admin bị từ chối 403."""
    res = customer_client.get("/api/v1/admin/users")
    assert res.status_code == 403


def test_10_admin_users_unauthenticated_and_full_rbac(db_session):
    """Chưa đăng nhập -> 401; CUSTOMER / SHIPPER gọi mọi route Admin Users -> 403."""
    def override_get_db():
        yield db_session

    cust = db_session.query(User).filter(User.username == "cust_free").first()
    shipper = db_session.query(User).filter(User.username == "shipper_test").first()

    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as unauth_client:
        assert unauth_client.get("/api/v1/admin/users").status_code == 401
        assert unauth_client.get("/api/v1/admin/users/stats").status_code == 401
        assert unauth_client.get(f"/api/v1/admin/users/{cust.user_id}").status_code == 401
        assert unauth_client.get(f"/api/v1/admin/users/{cust.user_id}/statistics").status_code == 401
        assert (
            unauth_client.patch(
                f"/api/v1/admin/users/{cust.user_id}/block",
                json={"isBlocked": True, "reason": "Test"},
            ).status_code
            == 401
        )
        assert (
            unauth_client.patch(
                f"/api/v1/admin/users/{cust.user_id}/role",
                json={"role": "STAFF"},
            ).status_code
            == 401
        )
        assert unauth_client.delete(f"/api/v1/admin/users/{cust.user_id}").status_code == 401

    for non_admin in (cust, shipper):
        app.dependency_overrides[get_current_user] = (lambda u: (lambda: u))(non_admin)
        with TestClient(app) as client:
            assert client.get("/api/v1/admin/users/stats").status_code == 403
            assert client.get(f"/api/v1/admin/users/{cust.user_id}").status_code == 403
            assert client.get(f"/api/v1/admin/users/{cust.user_id}/statistics").status_code == 403
            assert (
                client.patch(
                    f"/api/v1/admin/users/{cust.user_id}/block",
                    json={"isBlocked": True, "reason": "Test"},
                ).status_code
                == 403
            )
            assert (
                client.patch(
                    f"/api/v1/admin/users/{cust.user_id}/role",
                    json={"role": "STAFF"},
                ).status_code
                == 403
            )
            assert client.delete(f"/api/v1/admin/users/{cust.user_id}").status_code == 403

    app.dependency_overrides.clear()


def test_11_get_users_sorting_pagination_and_validation(admin_client, db_session):
    """Kiểm tra tìm kiếm theo SĐT/userId, lọc ACTIVE/CUSTOMER, sắp xếp, phân trang & 422."""
    cust = db_session.query(User).filter(User.username == "cust_free").first()

    # Tìm theo số điện thoại & userId (SQLite lưu UUID dạng hex không dấu gạch ngang)
    res_phone = admin_client.get("/api/v1/admin/users", params={"search": "0911222333"})
    assert res_phone.status_code == 200
    assert len(res_phone.json()["data"]["content"]) == 1

    res_uid = admin_client.get("/api/v1/admin/users", params={"search": cust.user_id.hex})
    assert res_uid.status_code == 200
    assert len(res_uid.json()["data"]["content"]) == 1

    # Lọc status=ACTIVE & role=SHIPPER (và kiểm tra status=ACTIVE chung)
    res_active_shipper = admin_client.get(
        "/api/v1/admin/users", params={"status": "ACTIVE", "role": "SHIPPER"}
    )
    assert res_active_shipper.status_code == 200
    items = res_active_shipper.json()["data"]["content"]
    assert len(items) == 1
    assert items[0]["status"] == "ACTIVE"
    assert items[0]["role"] == "SHIPPER"

    res_active_all = admin_client.get("/api/v1/admin/users", params={"status": "ACTIVE"})
    assert res_active_all.status_code == 200
    assert len(res_active_all.json()["data"]["content"]) == 4

    # Sắp xếp fullName asc
    res_sort = admin_client.get(
        "/api/v1/admin/users", params={"sortBy": "fullName", "sortDir": "asc"}
    )
    assert res_sort.status_code == 200
    names = [u["fullName"] for u in res_sort.json()["data"]["content"]]
    assert names == sorted(names)

    # Phân trang page=1, page_size=2
    res_p1 = admin_client.get("/api/v1/admin/users", params={"page": 1, "page_size": 2})
    assert res_p1.status_code == 200
    assert res_p1.json()["data"]["total"] == 5
    assert res_p1.json()["data"]["total_pages"] == 3
    assert len(res_p1.json()["data"]["content"]) == 2

    # Validation lỗi -> 422
    assert admin_client.get("/api/v1/admin/users", params={"page": -1}).status_code == 422
    assert admin_client.get("/api/v1/admin/users", params={"page_size": 101}).status_code == 422
    assert admin_client.get("/api/v1/admin/users", params={"role": "UNKNOWN"}).status_code == 422


def test_12_get_user_statistics_and_shipping_addresses(admin_client, db_session):
    """GET /api/v1/admin/users/{userId}/statistics & chi tiết địa chỉ giao hàng."""
    user = db_session.query(User).filter(User.username == "cust_order").first()

    # Seed địa chỉ giao hàng + đơn CANCELLED + sản phẩm cho đơn hàng
    province = Province(code="79", name="TP. Hồ Chí Minh", full_name="Thành phố Hồ Chí Minh")
    ward = Ward(code="001", name="Bến Nghé", full_name="Phường Bến Nghé", province_code="79")
    db_session.add_all([province, ward])
    db_session.commit()

    addr = ShippingAddress(
        user_id=user.user_id,
        recipient_name="Customer Order",
        phone="0988777666",
        province_code="79",
        ward_code="001",
        address_line="123 Lê Lợi",
        is_default=True,
    )
    cat = Category(category_id=10, category_name="Phụ kiện", slug="phu-kien")
    db_session.add_all([addr, cat])
    db_session.commit()

    prod = Product(
        product_id=10,
        product_name="Bàn phím cơ K2",
        price=Decimal("500000.00"),
        quantity=5,
        sold=1,
        category_id=10,
    )
    cancelled_order = Order(
        order_id="OD_TEST_CANCEL_02",
        user_id=user.user_id,
        order_date=datetime.now(UTC) - timedelta(hours=1),
        status="CANCELLED",
        total=Decimal("999000.00"),
        shipping_recipient_name="Người Nhận Hủy",
        shipping_phone="0988000111",
        shipping_province_code="79",
        shipping_province_name="TP. Hồ Chí Minh",
        shipping_ward_code="001",
        shipping_ward_name="Bến Nghé",
        shipping_address_line="99 Hai Bà Trưng",
        payment_method="COD",
        payment_status="PENDING",
    )
    db_session.add_all([prod, cancelled_order])
    db_session.commit()

    db_session.add(
        OrderDetail(
            order_id="OD_TEST_USER_ORDER_01",
            product_id=10,
            quantity=1,
            price=Decimal("500000.00"),
        )
    )
    db_session.commit()

    # Kiểm tra chi tiết user có shippingAddresses & invalid UUID -> 404
    res_detail = admin_client.get(f"/api/v1/admin/users/{user.user_id}")
    assert res_detail.status_code == 200
    assert len(res_detail.json()["data"]["shippingAddresses"]) == 1
    assert admin_client.get("/api/v1/admin/users/not-a-valid-uuid").status_code == 404

    # Statistics: total_orders = 2 nhưng total_spent chỉ tính đơn không CANCELLED (500000.0)
    res_stats = admin_client.get(f"/api/v1/admin/users/{user.user_id}/statistics")
    assert res_stats.status_code == 200
    stats = res_stats.json()["data"]
    assert stats["total_orders"] == 2
    assert stats["total_spent"] == 500000.0
    assert "123 Lê Lợi" in stats["address"]
    assert stats["orders"]["total"] == 2

    # Lọc theo status & tìm theo tên sản phẩm
    res_by_prod = admin_client.get(
        f"/api/v1/admin/users/{user.user_id}/statistics",
        params={"status": "COMPLETED", "search": "Bàn phím cơ"},
    )
    assert res_by_prod.status_code == 200
    assert res_by_prod.json()["data"]["orders"]["total"] == 1
    assert res_by_prod.json()["data"]["orders"]["items"][0]["order_id"] == "OD_TEST_USER_ORDER_01"

    # 404 & 422
    assert admin_client.get(f"/api/v1/admin/users/{uuid.uuid4()}/statistics").status_code == 404
    assert admin_client.get("/api/v1/admin/users/bad-uuid/statistics").status_code == 404
    assert (
        admin_client.get(f"/api/v1/admin/users/{user.user_id}/statistics", params={"page": 0}).status_code
        == 422
    )


def test_13_block_role_and_delete_edge_cases(admin_client, db_session):
    """Kiểm tra email notification khi khóa/mở khóa, đổi role STAFF/CUSTOMER, 404 & 422."""
    user = db_session.query(User).filter(User.username == "cust_free").first()
    mock_email = MagicMock()
    app.dependency_overrides[get_email_sender] = lambda: mock_email

    # Khóa với reason chỉ có khoảng trắng -> 422
    assert (
        admin_client.patch(
            f"/api/v1/admin/users/{user.user_id}/block",
            json={"isBlocked": True, "reason": "   "},
        ).status_code
        == 422
    )

    # Khóa thành công -> gọi send_account_status_changed(is_locked=True)
    res_block = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/block",
        json={"isBlocked": True, "reason": "Vi phạm chính sách"},
    )
    assert res_block.status_code == 200
    assert res_block.json()["data"]["reason"] == "Vi phạm chính sách"
    mock_email.send_account_status_changed.assert_called_once()
    assert mock_email.send_account_status_changed.call_args.kwargs["is_locked"] is True

    # Mở khóa -> gọi send_account_status_changed(is_locked=False)
    res_unblock = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/block",
        json={"isBlocked": False},
    )
    assert res_unblock.status_code == 200
    assert res_unblock.json()["data"]["reason"] is None
    assert mock_email.send_account_status_changed.call_count == 2

    # 404 khi block / role / delete user không tồn tại
    missing_id = str(uuid.uuid4())
    assert (
        admin_client.patch(
            f"/api/v1/admin/users/{missing_id}/block",
            json={"isBlocked": False},
        ).status_code
        == 404
    )
    assert (
        admin_client.patch(
            f"/api/v1/admin/users/{missing_id}/role",
            json={"role": "STAFF"},
        ).status_code
        == 404
    )
    assert admin_client.delete(f"/api/v1/admin/users/{missing_id}").status_code == 404
    assert admin_client.delete("/api/v1/admin/users/bad-uuid").status_code == 404

    # Đổi role sang STAFF -> 200, sang INVALID -> 422, và nếu Role không tồn tại trong DB -> 404
    res_staff = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/role",
        json={"role": "STAFF"},
    )
    assert res_staff.status_code == 200
    assert res_staff.json()["data"]["role"] == "STAFF"

    assert (
        admin_client.patch(
            f"/api/v1/admin/users/{user.user_id}/role",
            json={"role": "SUPERADMIN"},
        ).status_code
        == 422
    )

    # Đổi role sang CUSTOMER map về Role.code == 'USER' -> nếu DB có code='CUSTOMER' (không có 'USER') sẽ trả 404
    res_cust_404 = admin_client.patch(
        f"/api/v1/admin/users/{user.user_id}/role",
        json={"role": "CUSTOMER"},
    )
    assert res_cust_404.status_code == 404
