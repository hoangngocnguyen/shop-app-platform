# Kiến trúc Shop4U

Shop4U gồm ứng dụng web Next.js cho khách hàng, quản trị viên và shipper, cùng backend FastAPI cung cấp API dưới tiền tố `/api/v1`. Khi phát triển local, Next.js chạy ở cổng 3000, FastAPI ở 8000. Docker Compose cung cấp PostgreSQL 17 và Redis 7.

```mermaid
flowchart LR
    U[Khách hàng / Admin / Shipper] --> W[Next.js]
    W -->|Đăng nhập| A[Supabase Auth]
    W -->|HTTP và access token| B[FastAPI]
    B -->|Xác thực token| A
    B -->|SQLAlchemy| D[(PostgreSQL)]
    B -->|Khóa tạo đơn và dữ liệu tạm| R[(Redis)]
    B -->|Khởi tạo giao dịch| P[VNPAY / SePay]
    P -->|IPN / webhook| B
    B --> M[Cloudinary · ảnh]
    B --> E[SMTP · email]
    B --> G[Gemini · trợ lý mua sắm]
```

## Tổ chức mã nguồn

Ba nhóm người dùng dùng chung ứng dụng Next.js. Thư mục [app](../frontend/src/app) định nghĩa các trang của cửa hàng, khu quản trị và khu giao hàng. Thư mục [features](../frontend/src/features) chứa giao diện và mã gọi API theo nghiệp vụ. Phần dùng chung cho phiên Supabase và HTTP client nằm trong [lib](../frontend/src/lib).

FastAPI chạy các phân hệ trong cùng một ứng dụng. [Router API v1](../backend/src/app/api/v1/router.py) đăng ký các router công khai, router cho người đã đăng nhập, quản trị và shipper. Khi lần theo một request, bắt đầu từ router của [phân hệ](../backend/src/app/modules) để xem quyền truy cập và schema Pydantic, sau đó đi vào service xử lý nghiệp vụ. Các phân hệ dùng SQLAlchemy để đọc và ghi PostgreSQL. Alembic quản lý phiên bản schema.

## Phân hệ và trách nhiệm

| Phân hệ | Dữ liệu và trách nhiệm |
|---|---|
| Tài khoản và địa chỉ | Supabase Auth quản lý phiên đăng nhập. Backend liên kết danh tính với hồ sơ và vai trò trong `users`, `roles` để kiểm tra quyền. Sổ địa chỉ của khách tham chiếu danh mục tỉnh và phường. |
| Danh mục, sản phẩm và kho | Danh mục tổ chức cây sản phẩm. Sản phẩm giữ giá và tồn hiện tại. Quản trị ghi nhận hàng nhập bằng phiếu và các dòng chi tiết để theo dõi nguồn tăng tồn. |
| Flash Sale | Quản trị lập chiến dịch, khung giờ và danh sách sản phẩm áp dụng. Mỗi sản phẩm trong khung giờ có giá, hạn mức và lượng đã bán riêng. Cửa hàng, giỏ hàng và checkout dùng các thông tin này khi hiển thị hoặc kiểm tra giá. |
| Nội dung và media | Quản trị quản lý banner, chủ đề và bài viết. Cửa hàng đọc nội dung qua API công khai. Cloudinary lưu ảnh, còn backend quản lý thông tin ảnh gắn với bản ghi nghiệp vụ. |
| Giỏ hàng, đơn, thanh toán và giao hàng | Giỏ giữ lựa chọn của khách. Checkout trả giá và số lượng để khách xác nhận. Đơn lưu thông tin lúc mua, kết quả thanh toán và nhật ký. Shipper nhận đơn, ghi kết quả giao và tải ảnh minh chứng. |
| Đánh giá và thống kê | Đánh giá liên kết với từng dòng đơn và sản phẩm. Backend tính điểm sản phẩm từ các đánh giá đang hiển thị. Dashboard quản trị đọc các API tổng hợp doanh thu, đơn hàng, sản phẩm và khách hàng. |
| Trợ lý mua sắm và email | Chat dùng chính sách cửa hàng và dữ liệu sản phẩm để trả lời khách qua Gemini. Phân hệ email dùng template và SMTP cho các thông báo tài khoản và đơn hàng. |

## Các luồng dữ liệu tiêu biểu

**Nhập hàng và mở bán.** Quản trị lập phiếu nhập với sản phẩm, số lượng và giá nhập. Phiếu nháp cho phép sửa. Khi hoàn tất phiếu, backend tăng `products.quantity` và ghi nhận trạng thái hoàn tất trong cùng giao dịch. Cửa hàng và checkout đọc lượng tồn của sản phẩm đó. Điểm bắt đầu trong mã là [dịch vụ nhập kho](../backend/src/app/modules/admin/stock_receipts/service.py).

**Khuyến mãi theo khung giờ.** PostgreSQL lưu cấu hình Flash Sale và lượng đã bán, Redis hỗ trợ giữ suất khi có nhiều lượt mua. Khi ứng dụng FastAPI khởi động, một tác vụ nền định kỳ tìm các đơn Flash Sale đang chờ thanh toán đã hết hạn, hoàn tồn và ghi nhận hủy đơn. [Tác vụ xử lý hết hạn](../backend/src/app/modules/flash_sales/scheduler.py).

**Tư vấn sản phẩm.** Khi khách đặt câu hỏi, backend tìm các đoạn chính sách liên quan và tra sản phẩm tương tự từ dữ liệu embedding đã đồng bộ. Backend gửi ngữ cảnh này cùng lịch sử hội thoại gần nhất cho Gemini, sau đó trả câu trả lời, nguồn chính sách và sản phẩm được nhắc tới cho giao diện chat. [Dịch vụ chat](../backend/src/app/modules/chat/service.py).

**Mua hàng và giao nhận.** Sau bước preview, client gửi snapshot, địa chỉ, phương thức thanh toán và `Idempotency-Key`. Backend dùng Redis để nhận diện yêu cầu lặp, kiểm tra lại giá và tồn, rồi ghi đơn, trừ kho và xóa các dòng giỏ đã chọn trong cùng giao dịch. Client dùng mã đơn để khởi tạo thanh toán hoặc theo dõi giao nhận. Kết quả thanh toán và tiến độ giao hàng được lưu ở hai trường trạng thái riêng. [Luồng tích hợp từ giỏ đến giao hàng](api-integration.md).

**Đọc tiếp** · [Hướng dẫn tích hợp API](api-integration.md) · [Thiết kế dữ liệu](backend/database.md) · [Thiết lập local](development/setup.md)
