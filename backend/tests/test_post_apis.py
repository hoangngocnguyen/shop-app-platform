"""
Bộ kiểm thử tự động cho Posts & Topics APIs (Admin + Client Public).
Sử dụng SQLite in-memory để chạy độc lập, không phụ thuộc database thật.
"""

import os
import sys
import uuid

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
from src.app.modules.roles.model import Role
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
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()

    admin_role = Role(id=1, code="ADMIN", name="Quản trị viên")
    user_role = Role(id=2, code="USER", name="Khách hàng")
    session.add_all([admin_role, user_role])
    session.commit()

    admin_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="admin_posts",
        email="admin_posts@shopapp.vn",
        name="Admin Posts",
        role_id=1,
        is_blocked=False,
    )
    normal_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="user_posts",
        email="user_posts@shopapp.vn",
        name="User Posts",
        role_id=2,
        is_blocked=False,
    )
    session.add_all([admin_user, normal_user])
    session.commit()

    session.info["admin_user"] = admin_user
    session.info["normal_user"] = normal_user

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def admin_client(db_session):
    admin_user = db_session.info["admin_user"]

    def override_get_db():
        yield db_session

    def override_get_current_user():
        return admin_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def user_client(db_session):
    normal_user = db_session.info["normal_user"]

    def override_get_db():
        yield db_session

    def override_get_current_user():
        return normal_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def public_client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_admin_posts_rbac(public_client, user_client):
    assert public_client.get("/api/v1/admin/posts").status_code in (401, 403)
    assert user_client.get("/api/v1/admin/posts").status_code == 403


def test_topic_crud_and_public_posts_lifecycle(admin_client, public_client):
    # 1. Tạo, xem, cập nhật chủ đề bài viết
    res_topic = admin_client.post(
        "/api/v1/admin/posts/topics",
        json={"name": "Tin công nghệ", "slug": "tin-cong-nghe"},
    )
    assert res_topic.status_code == 201
    topic_id = res_topic.json()["data"]["id"]

    assert admin_client.get("/api/v1/admin/posts/topics").status_code == 200
    assert admin_client.get(f"/api/v1/admin/posts/topics/{topic_id}").status_code == 200
    res_topic_upd = admin_client.put(
        f"/api/v1/admin/posts/topics/{topic_id}",
        json={"name": "Tin công nghệ mới"},
    )
    assert res_topic_upd.status_code == 200
    assert res_topic_upd.json()["data"]["name"] == "Tin công nghệ mới"

    # 2. Tạo bài viết nháp (DRAFT), xem danh sách & chi tiết Admin, cập nhật PUT
    res_post = admin_client.post(
        "/api/v1/admin/posts",
        json={
            "title": "Đánh giá laptop văn phòng đáng mua 2026",
            "slug": "danh-gia-laptop-van-phong-2026",
            "summary": "Tổng hợp các mẫu laptop pin trâu, gọn nhẹ.",
            "content": "<p>Nội dung bài viết chi tiết</p>",
            "topic_id": topic_id,
            "status": "DRAFT",
        },
    )
    assert res_post.status_code == 201
    post_id = res_post.json()["data"]["id"]

    assert admin_client.get("/api/v1/admin/posts").status_code == 200
    assert admin_client.get(f"/api/v1/admin/posts/{post_id}").status_code == 200

    res_put_post = admin_client.put(
        f"/api/v1/admin/posts/{post_id}",
        json={"title": "Đánh giá laptop văn phòng 2026 (Cập nhật)"},
    )
    assert res_put_post.status_code == 200

    # Bài DRAFT chưa xuất hiện trên API Public
    res_pub_empty = public_client.get("/api/v1/posts")
    assert res_pub_empty.status_code == 200
    assert res_pub_empty.json()["total"] == 0

    # 3. Xuất bản bài viết (PATCH status -> PUBLISHED)
    res_publish = admin_client.patch(
        f"/api/v1/admin/posts/{post_id}/status",
        json={"status": "PUBLISHED"},
    )
    assert res_publish.status_code == 200
    assert res_publish.json()["data"]["status"] == "PUBLISHED"

    # 4. API Public: topics, list, by-topic, detail
    assert public_client.get("/api/v1/posts/topics").status_code == 200

    res_pub_list = public_client.get("/api/v1/posts", params={"topic": "tin-cong-nghe"})
    assert res_pub_list.status_code == 200
    assert res_pub_list.json()["total"] == 1

    res_by_topic = public_client.get("/api/v1/posts/tin-cong-nghe")
    assert res_by_topic.status_code == 200
    assert res_by_topic.json()["total"] == 1

    res_pub_detail = public_client.get(
        "/api/v1/posts/tin-cong-nghe/danh-gia-laptop-van-phong-2026"
    )
    assert res_pub_detail.status_code == 200
    assert res_pub_detail.json()["id"] == post_id

    # 5. Xóa bài viết & xóa chủ đề
    assert admin_client.delete(f"/api/v1/admin/posts/{post_id}").status_code == 200
    assert (
        admin_client.delete(f"/api/v1/admin/posts/topics/{topic_id}").status_code == 200
    )
