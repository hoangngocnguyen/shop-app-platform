# Đóng góp cho Shop App Platform

Cảm ơn bạn đã quan tâm đóng góp. Trước khi bắt đầu, vui lòng đọc [README](README.md), tài liệu kỹ thuật tương ứng trong [`docs/`](docs/README.md) và [Quy tắc ứng xử](CODE_OF_CONDUCT.md).

## Bắt đầu

Thành viên nhóm có thể clone repository và tạo nhánh từ `main`. Cộng tác viên bên ngoài có thể fork repository trước khi clone:

```bash
git clone https://github.com/hoangngocnguyen/shop-app-platform.git
cd shop-app-platform
git switch main
git pull --ff-only
git switch -c feature/ten-thay-doi
```

Đặt tên nhánh theo loại công việc:

- `feature/...` — tính năng mới
- `fix/...` — sửa lỗi
- `test/...` — bổ sung hoặc sửa test
- Có thể dùng `docs/...` hoặc `chore/...` cho tài liệu và công việc bảo trì.

## Commit

Dùng Conventional Commits, viết ngắn gọn và mô tả đúng thay đổi:

```text
feat: thêm lọc sản phẩm theo danh mục
fix: xử lý lỗi cập nhật số lượng giỏ hàng
test: bổ sung kiểm thử API đánh giá
docs: cập nhật hướng dẫn cài đặt local
```

Không commit file `.env`, `.env.local`, secret, token hoặc dữ liệu cá nhân. Chỉ commit file cấu hình mẫu đã loại bỏ thông tin nhạy cảm.

## Trước khi mở Pull Request

Chạy các kiểm tra phù hợp với phần đã sửa.

Backend, từ thư mục `backend/`:

```bash
uv run pytest
uv run pytest --cov=src --cov-report=term-missing --cov-fail-under=60
```

Frontend, từ `frontend/`:

```bash
pnpm lint
pnpm build
```

PR cần đạt coverage tối thiểu 60% cho backend và lint frontend không có lỗi. Hiện repository chưa cấu hình CI tự động thực thi các ngưỡng này, vì vậy người mở PR cần đính kèm kết quả kiểm tra. Backend hiện chưa khai báo lệnh lint riêng trong `pyproject.toml`; không ghi nhận lint backend là đã chạy nếu chưa có công cụ được cấu hình.

## Mở Pull Request

Tạo PR vào `main`, dùng tiêu đề theo Conventional Commits và mô tả:

- Mục đích, phạm vi thay đổi và cách kiểm tra.
- Ảnh chụp màn hình nếu thay đổi giao diện.
- Migration hoặc thay đổi cấu hình môi trường nếu có.
- Các vấn đề còn lại hoặc bước cần người review lưu ý.

Giữ PR tập trung vào một mục tiêu, xử lý góp ý review và cập nhật nhánh từ `main` trước khi merge. Không đưa secret hoặc dữ liệu thật vào mô tả, log hay ảnh chụp.
