# Thiết lập môi trường phát triển

Tài liệu này hướng dẫn chạy backend và frontend từ source. Các lệnh được viết cho PowerShell hoặc shell tương thích; chạy lệnh từ đúng thư mục ghi kèm.

## Yêu cầu

- Git
- Docker Desktop hoặc Docker Engine cùng Docker Compose v2
- Python 3.13+ và `uv`
- Node.js và pnpm 11.5.1

Kiểm tra cài đặt:

```bash
git --version
docker compose version
python --version
uv --version
node --version
pnpm --version
```

## 1. Clone và cấu hình dịch vụ dùng chung

```bash
git clone https://github.com/hoangngocnguyen/shop-app-platform.git
cd shop-app-platform
```

Tạo `.env` tại root để Docker Compose đọc cấu hình PostgreSQL:

```powershell
Copy-Item .env.example .env
```

Đặt `POSTGRES_PASSWORD` và `SECRET_KEY` thành giá trị local riêng. Không dùng lại các giá trị mẫu cho môi trường chia sẻ hoặc production, và không commit `.env`.

Khởi động PostgreSQL và Redis:

```bash
docker compose up -d db redis
docker compose ps
```

Compose mở PostgreSQL ở `localhost:5433` và Redis ở `localhost:6379`.

## 2. Cấu hình và chạy backend

Từ root:

```powershell
cd backend
uv sync
```

Backend đọc `backend/.env.local` nếu file đó tồn tại; nếu không, backend đọc `backend/.env`. Tạo `backend/.env` và khai báo ít nhất:

```env
DATABASE_URL=postgresql+psycopg://shop_app_platform:<mat-khau-local>@localhost:5433/shop_app_platform
SECRET_KEY=<secret-key-local>
REDIS_URL=redis://localhost:6379/0
FRONTEND_URL=http://localhost:3000
```

Thay placeholder bằng giá trị phù hợp với `.env` ở root. Các tính năng dùng Supabase, Cloudinary, thanh toán, SMTP hoặc Gemini cần biến cấu hình riêng; xem `backend/src/app/core/config.py` và tài liệu module liên quan. Không chép secret thật vào tài liệu hoặc Git.

Từ thư mục `backend/`, chạy migration và dữ liệu mẫu:

```bash
uv run alembic upgrade head
```

Kiểm tra bằng `uv run alembic current`. Kết quả phải có `(head)`. Với database cũ đang ở trước revision `0fb7d499c830` và đã có đơn hàng, revision này dừng để bảo toàn dữ liệu. Cần lập phương án chuyển địa chỉ lịch sử sang các trường tỉnh và phường trước khi nâng cấp database đó.

Chỉ nạp dữ liệu mẫu vào database local dành cho phát triển sau khi đã có schema tương thích:

```bash
uv run python -m scripts.seed
```

Chạy API:

```bash
uv run uvicorn src.app.main:app --reload
```

- API: `http://localhost:8000`
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## 3. Cấu hình và chạy frontend

Mở terminal mới tại root:

```powershell
cd frontend
pnpm install
Copy-Item .env.local.example .env.local
```

Kiểm tra `NEXT_PUBLIC_API_URL` trong `frontend/.env.local` trỏ tới API local, thường là `http://localhost:8000/api/v1`. Điền các biến Supabase nếu cần cho luồng xác thực.

```bash
pnpm dev
```

Mở `http://localhost:3000`. Các lệnh frontend hiện có: `pnpm dev`, `pnpm lint`, `pnpm build` và `pnpm start`.

## 4. Kiểm tra backend

Từ `backend/`:

```bash
uv run pytest
uv run pytest --cov=src --cov-report=term-missing --cov-fail-under=60
```

## 5. Mobile

Thư mục `mobile/` hiện chưa có `pubspec.yaml`; chưa thể cài dependency hoặc chạy Flutter app từ checkout này. Khi module được khởi tạo, bổ sung hướng dẫn tương ứng tại đây.

## Lệnh thường dùng

| Tác vụ | Lệnh | Thư mục |
| --- | --- | --- |
| Bật PostgreSQL và Redis | `docker compose up -d db redis` | Root |
| Dừng dịch vụ, giữ dữ liệu | `docker compose stop db redis` | Root |
| Xem log PostgreSQL | `docker compose logs db` | Root |
| Đồng bộ backend dependencies | `uv sync` | `backend/` |
| Áp dụng migration | `uv run alembic upgrade head` | `backend/` |
| Nạp seed | `uv run python -m scripts.seed` | `backend/` |
| Chạy backend tests | `uv run pytest` | `backend/` |
| Cài frontend dependencies | `pnpm install` | `frontend/` |
| Chạy frontend lint | `pnpm lint` | `frontend/` |

Không chạy `docker compose down -v` trừ khi chủ động muốn xóa volume PostgreSQL/Redis và toàn bộ dữ liệu local.

## Xử lý lỗi thường gặp

- **Compose báo thiếu `POSTGRES_PASSWORD`:** kiểm tra `.env` ở root và chạy lệnh Compose từ root.
- **Backend không kết nối được PostgreSQL:** xác nhận container `db` healthy, `DATABASE_URL` dùng `localhost:5433` khi backend chạy trực tiếp trên host, và mật khẩu khớp root `.env`.
- **Backend không kết nối Redis:** xác nhận service `redis` đang chạy và `REDIS_URL=redis://localhost:6379/0`.
- **Frontend không gọi được API:** xác nhận backend đang chạy và `NEXT_PUBLIC_API_URL` đúng; khởi động lại Next.js sau khi thay `.env.local`.
- **Thiếu package:** chạy lại `uv sync` trong `backend/` hoặc `pnpm install` trong `frontend/`.
