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


def test_admin_posts_multipart_upload_and_filters(admin_client, db_session, monkeypatch):
    from unittest.mock import AsyncMock
    from src.app.modules.media.service import MediaService

    monkeypatch.setattr(
        MediaService,
        "upload_image",
        AsyncMock(return_value={"url": "https://cdn.example.com/thumb.png"}),
    )

    topic_res = admin_client.post(
        "/api/v1/admin/posts/topics",
        json={"name": "Hướng dẫn", "slug": "huong-dan"},
    )
    topic_id = topic_res.json()["data"]["id"]

    # Create post via multipart/form-data with file
    res_create = admin_client.post(
        "/api/v1/admin/posts",
        data={
            "title": "Bài viết multipart",
            "slug": "bai-viet-multipart",
            "summary": "Tóm tắt",
            "content": "<p>Nội dung</p>",
            "topic_id": str(topic_id),
            "status": "PENDING",
        },
        files={"file": ("thumb.png", b"fake-png-bytes", "image/png")},
    )
    assert res_create.status_code == 201
    data = res_create.json()["data"]
    assert data["thumbnail_url"] == "https://cdn.example.com/thumb.png"
    assert data["status"] == "PENDING"
    post_id = data["id"]

    # Update post via multipart/form-data with new file + status change
    monkeypatch.setattr(
        MediaService,
        "upload_image",
        AsyncMock(return_value={"url": "https://cdn.example.com/thumb2.png"}),
    )
    res_update = admin_client.put(
        f"/api/v1/admin/posts/{post_id}",
        data={
            "title": "Bài viết multipart đã sửa",
            "summary": "",
            "topic_id": str(topic_id),
            "status": "PUBLISHED",
        },
        files={"file": ("thumb2.png", b"fake-png-bytes-2", "image/png")},
    )
    assert res_update.status_code == 200
    assert res_update.json()["data"]["thumbnail_url"] == "https://cdn.example.com/thumb2.png"
    assert res_update.json()["data"]["status"] == "PUBLISHED"

    # Admin list filters (status, topic_id, search)
    res_filtered = admin_client.get(
        "/api/v1/admin/posts",
        params={"status": "PUBLISHED", "topic_id": topic_id, "search": "multipart"},
    )
    assert res_filtered.status_code == 200
    assert res_filtered.json()["data"]["total"] == 1


def test_editor_permissions_and_archive_restore(admin_client, db_session):
    editor_role = Role(id=3, code="EDITOR", name="Biên tập viên")
    db_session.add(editor_role)
    db_session.commit()

    editor_user = User(
        user_id=uuid.uuid4(),
        auth_user_id=uuid.uuid4(),
        username="editor_posts",
        email="editor_posts@shopapp.vn",
        name="Editor Posts",
        role_id=3,
        is_blocked=False,
    )
    db_session.add(editor_user)
    db_session.commit()

    # Admin tạo 1 bài viết trước
    admin_post_res = admin_client.post(
        "/api/v1/admin/posts",
        json={
            "title": "Bài của Admin",
            "slug": "bai-cua-admin",
            "content": "<p>Admin</p>",
            "status": "DRAFT",
        },
    )
    admin_post_id = admin_post_res.json()["data"]["id"]

    # Chuyển sang client của Editor
    def override_get_db():
        yield db_session

    def override_editor():
        return editor_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_editor
    editor_client = TestClient(app)

    try:
        # Editor tạo bài của mình
        ed_post_res = editor_client.post(
            "/api/v1/admin/posts",
            json={
                "title": "Bài của Editor",
                "slug": "bai-cua-editor",
                "content": "<p>Editor</p>",
                "status": "DRAFT",
            },
        )
        assert ed_post_res.status_code == 201
        ed_post_id = ed_post_res.json()["data"]["id"]

        # Editor chỉ thấy bài của mình
        ed_list = editor_client.get("/api/v1/admin/posts")
        assert ed_list.status_code == 200
        assert ed_list.json()["data"]["total"] == 1

        # Editor không thể xem/sửa bài của Admin
        assert editor_client.get(f"/api/v1/admin/posts/{admin_post_id}").status_code == 403
        assert (
            editor_client.put(
                f"/api/v1/admin/posts/{admin_post_id}",
                json={"title": "Tiêu đề sửa trái phép"},
            ).status_code
            == 403
        )

        # Editor không thể tự publish/archive, xóa hoặc restore
        assert (
            editor_client.put(
                f"/api/v1/admin/posts/{ed_post_id}",
                json={"status": "PUBLISHED"},
            ).status_code
            == 403
        )
        assert (
            editor_client.patch(
                f"/api/v1/admin/posts/{ed_post_id}/status",
                json={"status": "PUBLISHED"},
            ).status_code
            == 403
        )
        assert editor_client.delete(f"/api/v1/admin/posts/{ed_post_id}").status_code == 403
        assert (
            editor_client.post(f"/api/v1/admin/posts/{ed_post_id}/restore").status_code
            == 403
        )
    finally:
        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user] = lambda: db_session.info["admin_user"]

    # Admin archive và restore bài viết
    assert (
        admin_client.post(f"/api/v1/admin/posts/{admin_post_id}/restore").status_code
        == 400
    )
    assert (
        admin_client.patch(
            f"/api/v1/admin/posts/{admin_post_id}/status",
            json={"status": "PUBLISHED"},
        ).status_code
        == 200
    )
    assert (
        admin_client.patch(
            f"/api/v1/admin/posts/{admin_post_id}/status",
            json={"status": "ARCHIVED"},
        ).status_code
        == 200
    )
    res_restored = admin_client.post(f"/api/v1/admin/posts/{admin_post_id}/restore")
    assert res_restored.status_code == 200
    assert res_restored.json()["data"]["status"] == "PUBLISHED"

    # Chuyển về DRAFT -> published_at = None
    res_draft = admin_client.patch(
        f"/api/v1/admin/posts/{admin_post_id}/status",
        json={"status": "DRAFT"},
    )
    assert res_draft.status_code == 200
    assert res_draft.json()["data"]["published_at"] is None


def test_posts_and_topics_error_paths(admin_client, public_client, db_session):
    from unittest.mock import MagicMock
    from sqlalchemy.exc import IntegrityError
    from src.app.core.exceptions import BadRequestException, DuplicateException, ForbiddenException
    from src.app.modules.posts.service import AdminPostService, TopicService

    # Topic 404 & duplicate slug
    t1 = admin_client.post(
        "/api/v1/admin/posts/topics",
        json={"name": "Tin tức", "slug": "tin-tuc"},
    ).json()["data"]["id"]
    t2 = admin_client.post(
        "/api/v1/admin/posts/topics",
        json={"name": "Mẹo vặt", "slug": "meo-vat"},
    ).json()["data"]["id"]

    assert (
        admin_client.post(
            "/api/v1/admin/posts/topics",
            json={"name": "Trùng", "slug": "tin-tuc"},
        ).status_code
        == 400
    )
    assert (
        admin_client.put(
            f"/api/v1/admin/posts/topics/{t2}",
            json={"slug": "tin-tuc"},
        ).status_code
        == 400
    )
    assert admin_client.get("/api/v1/admin/posts/topics/99999").status_code == 404
    assert TopicService.get_topics(db=db_session, topic_type="CATEGORY")

    # Post 404, invalid topic_id, duplicate slug
    assert admin_client.get("/api/v1/admin/posts/99999").status_code == 404
    assert (
        admin_client.post(
            "/api/v1/admin/posts",
            json={
                "title": "Bad topic",
                "slug": "bad-topic",
                "content": "x",
                "topic_id": 99999,
            },
        ).status_code
        == 404
    )

    p1 = admin_client.post(
        "/api/v1/admin/posts",
        json={
            "title": "Bài 1",
            "slug": "bai-1",
            "summary": "Từ khóa đặc biệt",
            "content": "x",
            "topic_id": t1,
            "status": "DRAFT",
        },
    ).json()["data"]["id"]
    p2 = admin_client.post(
        "/api/v1/admin/posts",
        json={
            "title": "Bài 2",
            "slug": "bai-2",
            "content": "x",
            "topic_id": t1,
            "status": "DRAFT",
        },
    ).json()["data"]["id"]
    admin_client.patch(f"/api/v1/admin/posts/{p1}/status", json={"status": "PUBLISHED"})
    admin_client.patch(f"/api/v1/admin/posts/{p2}/status", json={"status": "PUBLISHED"})

    assert (
        admin_client.post(
            "/api/v1/admin/posts",
            json={"title": "Bài trùng slug", "slug": "bai-1", "content": "Nội dung hợp lệ"},
        ).status_code
        == 400
    )

    # Public search, related posts & 404s
    res_search = public_client.get("/api/v1/posts", params={"search": "đặc biệt"})
    assert res_search.status_code == 200
    assert res_search.json()["total"] == 1

    res_detail = public_client.get("/api/v1/posts/tin-tuc/bai-1")
    assert res_detail.status_code == 200
    assert len(res_detail.json()["related_posts"]) == 1

    assert public_client.get("/api/v1/posts/tin-tuc/khong-ton-tai").status_code == 404
    assert public_client.get("/api/v1/posts/meo-vat/bai-1").status_code == 404

    # Service-level _normalize_role & _commit_post IntegrityError branches
    with pytest.raises(ForbiddenException):
        AdminPostService._normalize_role("CUSTOMER")

    mock_db = MagicMock()
    mock_db.commit.side_effect = IntegrityError("stmt", "params", Exception("err"))
    mock_db.scalar.return_value = 1
    with pytest.raises(DuplicateException):
        AdminPostService._commit_post(mock_db, "bai-1")

    mock_db.scalar.return_value = None
    with pytest.raises(BadRequestException):
        AdminPostService._commit_post(mock_db, "bai-moi")

