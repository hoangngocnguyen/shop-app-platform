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

## Email giao dịch

- Đổi thương hiệu email tại `SMTP_FROM_NAME` (mặc định `Shop4U`). Tên người gửi, tiêu đề mặc định, header, footer và nội dung đều dùng giá trị này. Cấu hình môi trường ghi đè mặc định; `.env.local` được ưu tiên hơn `.env`. Khởi động lại backend sau khi đổi cấu hình.
- Trong `src/app/modules/emails/templates/`: `base.html` chứa khung chung; `_theme.html` chứa màu; `_components.html` chứa card, hàng thông tin và nút; `_order_items.html` chứa bảng sản phẩm hai cột. CSS thiết yếu được render inline, media query chỉ tăng khoảng cách trên màn rộng.
- Tên phương thức thanh toán và định dạng tiền nằm trong các filter của `src/app/modules/emails/service.py`.

Tạo preview bằng dữ liệu giả, không gửi email:

```bash
uv run python -m scripts.preview_emails
```

Các file HTML nằm trong `../test-results/email-previews/`, gồm cả phiên bản bỏ thẻ `<style>` để kiểm tra inline CSS. Kiểm tra ở chiều rộng 320, 375, 414 và 600px; preview trình duyệt không thay thế việc kiểm tra thư thực tế trên Gmail Android/iOS và Outlook.

Chạy kiểm thử email:

```bash
uv run pytest tests/test_email_templates.py tests/test_email_and_auth_reset_service.py tests/test_auth_and_email_apis.py
```

## Tài liệu backend

- [Lệnh thường dùng](../docs/backend/instruction.md)
- [Quy chuẩn phát triển](../docs/backend/standards.md)
- [Thiết kế database](../docs/backend/database.md)
- [Logging](../docs/backend/logging.md)
