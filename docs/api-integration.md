# Tích hợp API Shop4U

Dùng `http://localhost:8000/api/v1` làm base URL khi chạy local. Các đường dẫn trong bài tính từ base URL này. Tra cứu toàn bộ operation, schema và trường bắt buộc tại [Swagger UI](http://localhost:8000/docs) hoặc tải [đặc tả OpenAPI](http://localhost:8000/openapi.json) khi backend đang chạy.

## Xác thực và đọc phản hồi

Đăng nhập qua Supabase của dự án và gửi access token của phiên trong header `Authorization: Bearer <access_token>`. Frontend cần `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Backend cần cấu hình Supabase tương ứng. Dùng hồ sơ của khách sở hữu giỏ, địa chỉ và đơn cho các bước mua hàng. Các route `/admin/orders` chấp nhận vai trò `ADMIN` hoặc `STAFF`. Các route `/shipper/orders` chấp nhận `SHIPPER` hoặc `ADMIN`. Seed dữ liệu riêng lẻ chưa tạo phiên đăng nhập.

Các API mua hàng bọc kết quả trong `{ "success": true, "message": "...", "data": ... }`. Khi gặp lỗi, đọc HTTP status, `error_code`, `message` và `errors` theo trường. Với 401, kiểm tra phiên và access token. Với 403, kiểm tra quyền của tài khoản. Với 422, sửa các trường được chỉ ra. Callback dành cho cổng thanh toán có định dạng phản hồi riêng.

## Ví dụ từ giỏ hàng đến tạo đơn

1. Gọi `POST /cart/items` với JSON `{"product_id":101,"quantity":2}`. Dùng `GET /cart` để đọc `data.items[].cart_item_id`. Ví dụ bên dưới giả sử dòng đã chọn có ID 31. Dùng ID thực trên máy đang chạy.
2. Gọi `GET /shipping-addresses` và lấy `id` của địa chỉ khách chọn, ví dụ 9. Nếu danh sách rỗng, tạo địa chỉ qua `POST /shipping-addresses` theo schema trong Swagger.
3. Gọi `POST /checkout/preview` với JSON `{"checkout_type":"CART","cart_item_ids":[31]}`. Đọc `data.items`, `data.subtotal`, `data.cart_item_ids` và `data.allow_cod`. Với mua ngay, dùng `{"checkout_type":"BUY_NOW","buy_now_item":{"product_id":101,"quantity":2}}`.
4. Gọi `POST /orders` với `Content-Type: application/json`, access token và header `Idempotency-Key` mới cho lần xác nhận. Sao chép giá, số lượng và tổng từ preview mới nhất. Ví dụ dưới đây ứng với đơn giá 100.000 và preview cho phép COD.

```json
{
  "checkout_type": "CART",
  "cart_item_ids": [31],
  "items": [{"product_id": 101, "quantity": 2, "price": "100000.00"}],
  "expected_subtotal": "200000.00",
  "address_id": 9,
  "payment_method": "COD"
}
```

HTTP 201 trả về `data.order_id`. Khi mất kết nối sau khi gửi, giữ nguyên payload và khóa cho lần thử lại. Với Redis hoạt động, yêu cầu đang xử lý có khóa 30 giây và có thể trả 409 `ORDER_IN_PROGRESS`; kết quả thành công được giữ 900 giây và lần gọi lại nhận cùng mã đơn. Khi Redis gián đoạn hoặc quá thời gian lưu, đối chiếu lịch sử đơn trước khi gửi tiếp. Khi giỏ, giá hoặc tồn đã đổi, đọc `error_code` (ví dụ `CART_CHANGED` hoặc `PRICE_CHANGED`), tải lại preview và cho khách xác nhận lại.

## Thanh toán và đối chiếu

Gửi `POST /payments/create-payment` với JSON chỉ chứa `order_id` vừa nhận. Backend lấy số tiền và phương thức từ đơn.

| Phương thức | Thao tác của client |
|---|---|
| `COD` | Hiển thị xác nhận thu tiền khi giao. `data.payment_url` bằng `null`. |
| `VNPAY` | Chuyển người dùng tới `data.payment_url`. Đối chiếu kết quả sau khi quay về với chi tiết đơn. Backend có endpoint return và IPN cho VNPAY. |
| `BANK_TRANSFER` | Hiển thị `data.qr_data` gồm ảnh QR, số tiền, nội dung chuyển khoản và hạn thanh toán. SePay báo giao dịch cho backend qua webhook. |

Gọi `GET /orders/{order_id}` bằng token của khách, đọc `status` và `payment_status` trong dữ liệu đơn. Đọc lịch sử bằng `GET /orders`. Với `PAYMENT_EXPIRED`, tải lại chi tiết trước khi hiển thị hành động kế tiếp.

## Bàn giao cho shipper

Quản trị xác nhận đơn qua `PATCH /admin/orders/{order_id}/confirm`. Danh sách chờ giao gồm đơn PROCESSING hoặc SHIPPING chưa có shipper và đã thanh toán hoặc dùng COD. Tiếp đó, dùng tài khoản shipper để gọi `GET /shipper/orders/available`, chọn đơn và gọi `POST /shipper/orders/{order_id}/pickup`. Theo dõi đơn đã nhận ở `GET /shipper/orders/my`. Khi giao thành công, gửi `POST /shipper/orders/{order_id}/deliver` dưới dạng multipart với file `proof_image` và `note` tùy chọn. Khi giao thất bại, dùng `POST /shipper/orders/{order_id}/fail` với `reason_code` theo Swagger. Khách có thể xác nhận đơn đã giao qua `PATCH /orders/{order_id}/complete`.

[Kiến trúc hệ thống](architecture.md) · [Thiết lập môi trường](development/setup.md) · [Mục lục tài liệu](README.md)
