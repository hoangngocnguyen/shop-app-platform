"""
Bộ kiểm thử tự động cho Locations APIs (/api/v1/locations).
Sử dụng SQLite in-memory để chạy độc lập.
"""

import os
import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from src.app.core.database import Base, get_db
from src.app.main import app
from src.app.modules.locations.model import Province, Ward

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

    p1 = Province(code="01", name="Hà Nội", full_name="Thành phố Hà Nội")
    p2 = Province(code="46", name="Thừa Thiên Huế", full_name="Thành phố Huế")
    session.add_all([p1, p2])
    session.commit()

    w1 = Ward(
        code="00001",
        name="Phúc Xá",
        full_name="Phường Phúc Xá",
        province_code="01",
    )
    w2 = Ward(
        code="19753",
        name="Phú Hội",
        full_name="Phường Phú Hội",
        province_code="46",
    )
    session.add_all([w1, w2])
    session.commit()

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_get_provinces(client):
    res = client.get("/api/v1/locations/provinces")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) == 2
    codes = {p["code"] for p in data}
    assert codes == {"01", "46"}


def test_get_wards_by_province(client):
    res = client.get("/api/v1/locations/provinces/46/wards")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) == 1
    assert data[0]["code"] == "19753"

    res_missing = client.get("/api/v1/locations/provinces/99/wards")
    assert res_missing.status_code == 404
