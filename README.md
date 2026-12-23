# Shop App Platform

> Nền tảng thương mại điện tử đa nền tảng được phát triển trong khuôn khổ học phần Phần mềm mã nguồn mở, Nhóm 2.

Shop App Platform cung cấp trải nghiệm mua sắm trực tuyến và giao diện quản trị, với API backend riêng và frontend web. Repo hiện có backend FastAPI, frontend Next.js và thư mục `mobile/` dành cho ứng dụng di động (chưa có cấu hình Flutter để chạy).

## Tính năng chính

- Duyệt sản phẩm, giỏ hàng, đặt hàng và theo dõi đơn hàng.
- Quản trị sản phẩm, danh mục, người dùng, đơn hàng và chương trình khuyến mãi.
- Đánh giá sản phẩm, bài viết và các luồng tích hợp thanh toán.

Chạy seed sẽ tạo một số hồ sơ người dùng mẫu, nhưng repo không cung cấp mật khẩu đăng nhập demo; xác thực cần cấu hình Supabase.

## Công nghệ

- **Backend:** Python 3.13+, FastAPI, SQLAlchemy, Alembic, PostgreSQL, Redis, `uv`.
- **Frontend:** Next.js, React, TypeScript, pnpm.
- **Hạ tầng local:** Docker Compose cho PostgreSQL và Redis.

## Chạy local nhanh

### Yêu cầu

Git, Docker Compose v2, Python 3.13+, `uv`, Node.js và pnpm 11.5.1.

### 1. Cấu hình và khởi động dịch vụ dữ liệu

```powershell
Copy-Item .env.example .env
```

Sửa `POSTGRES_PASSWORD` và `SECRET_KEY` trong `.env` thành giá trị riêng cho máy local, sau đó chạy từ thư mục gốc:

```bash
docker compose up -d db redis
```

PostgreSQL được mở ở cổng `5433`; Redis ở cổng `6379`.

### 2. Cài và chạy backend

```powershell
cd backend
uv sync
Copy-Item ..\.env .env
```

Sửa `backend/.env` để dùng `DATABASE_URL` trỏ tới `localhost:5433`, ví dụ:

```env
DATABASE_URL=postgresql+psycopg://shop_app_platform:<mat-khau-local>@localhost:5433/shop_app_platform
SECRET_KEY=<secret-key-local>
REDIS_URL=redis://localhost:6379/0
```

Sau đó chạy migration, seed dữ liệu và API:

```bash
uv run alembic upgrade head
uv run python -m scripts.seed
uv run uvicorn src.app.main:app --reload
```

API: `http://localhost:8000` · Swagger: `http://localhost:8000/docs`.

### 3. Cài và chạy frontend

Mở terminal khác tại root:

```powershell
cd frontend
pnpm install
Copy-Item .env.local.example .env.local
pnpm dev
```

Frontend: `http://localhost:3000`. Các biến tích hợp ngoài (như Supabase) có thể cần cấu hình theo tính năng sử dụng.

### Chạy test backend

Từ `backend/`:

```bash
uv run pytest
uv run pytest --cov=src --cov-report=term-missing --cov-fail-under=60
```

## Tài liệu

- [Hướng dẫn đầy đủ để thiết lập môi trường](docs/development/setup.md)
- [Mục lục tài liệu dự án](docs/README.md)
- [Hướng dẫn Backend](backend/README.md) · [Hướng dẫn Frontend](frontend/README.md)
- [Quy trình đóng góp](CONTRIBUTING.md) · [Quy tắc ứng xử](CODE_OF_CONDUCT.md) · [Chính sách bảo mật](SECURITY.md)

## Thành viên nhóm

| STT | Mã sinh viên | Họ và tên |
| --- | --- | --- |
| 1 | 23T1080015 | Nguyễn Ngọc Huy Hoàng |
| 2 | 23T1020634 | Võ Ngọc Minh Châu |
| 3 | 23T1020557 | Nguyễn Thu Trang |
| 4 | 23T1020436 | Ngô Lê Nam Quyền |
