# Backend

API cho Shop App Platform được xây dựng bằng FastAPI, SQLAlchemy 2 và PostgreSQL; Redis được dùng trong các luồng cần cache/coordination.

## Chạy local

Xem [hướng dẫn setup đầy đủ](../docs/development/setup.md). Tóm tắt: bật PostgreSQL và Redis bằng Compose ở root, tạo `backend/.env`, rồi chạy từ thư mục này:

```bash
uv sync
uv run alembic upgrade head
uv run python -m scripts.seed
uv run uvicorn src.app.main:app --reload
```

API docs ở `http://localhost:8000/docs`.

## Kiểm tra

```bash
uv run pytest
uv run pytest --cov=src --cov-report=term-missing --cov-fail-under=60
```

## Tài liệu backend

- [Lệnh thường dùng](../docs/backend/instruction.md)
- [Quy chuẩn phát triển](../docs/backend/standards.md)
- [Thiết kế database](../docs/backend/database.md)
- [Logging](../docs/backend/logging.md)
