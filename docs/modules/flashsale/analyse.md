# Phân tích hiện trạng module Flash Sale

## 1. Phạm vi và cấu trúc

Backend đăng ký hai router Flash Sale trong API v1 tại `backend/src/app/api/v1/router.py`:

- Router khách hàng: prefix `/flash-sales`, khai báo trong [router.py](../../../backend/src/app/modules/flash_sales/router.py).
- Router quản trị: prefix `/admin/flash-sales`, khai báo trong [admin_router.py](../../../backend/src/app/modules/flash_sales/admin_router.py).
- Cả hai router được gắn dưới `/api/v1`; do đó endpoint đầy đủ bắt đầu bằng `/api/v1`.
- Toàn bộ router quản trị yêu cầu role `ADMIN`.

Mô hình dữ liệu hiện tại tổ chức theo `FlashSaleCampaign → FlashSaleSlot → FlashSaleItem`. Campaign chứa thông tin chiến dịch; slot thuộc campaign; item gắn sản phẩm vào một slot và lưu giá, quota, số đã bán, giới hạn mỗi khách, phương thức COD và trạng thái hoạt động.

## 2. Trạng thái

Campaign và slot lưu `is_active` dạng boolean; item cũng có `is_active`. Model không lưu một trường `campaign_status` riêng.

Slot response có `status` được tính từ thời điểm hiện tại và khoảng `start_at`–`end_at`:

- `UPCOMING`: chưa đến thời gian bắt đầu.
- `ACTIVE`: đang nằm trong khoảng thời gian của slot.
- `ENDED`: đã qua thời gian kết thúc.

Danh sách campaign quản trị lọc theo `period` với các giá trị `upcoming`, `ongoing`, `ended`. Đây là điều kiện lọc theo thời gian, không phải trạng thái được lưu trong campaign.

## 3. API khách hàng

| Method | Endpoint | Hành vi hiện tại |
|---|---|---|
| `GET` | `/api/v1/flash-sales/active` | Trả `server_time`, các slot đang diễn ra và tối đa 5 slot sắp tới. Chỉ lấy campaign và slot đang bật; response slot chỉ gồm item đang bật. |
| `GET` | `/api/v1/flash-sales/slots/{slot_id}/items` | Trả danh sách item đang bật theo trang. Query: `page` mặc định 1, `page_size` mặc định 20, giới hạn tối đa 100. Slot hoặc campaign tạm ngưng thì endpoint trả not found. |

Trong `router.py` hiện không khai báo endpoint công khai để liệt kê tất cả slot. Thông tin Flash Sale gắn vào sản phẩm được định nghĩa ở schema/service, nhưng không được khai báo thành route trong router Flash Sale này.

## 4. API quản trị

Các endpoint dưới đây có prefix chung `/api/v1/admin/flash-sales` và yêu cầu role `ADMIN`.

### Campaign

| Method | Endpoint | Hành vi hiện tại |
|---|---|---|
| `GET` | `/campaigns` | Danh sách có phân trang; query `page` (mặc định 1), `page_size` (mặc định 10, tối đa 100), `is_active`, `period` (`upcoming`, `ongoing` hoặc `ended`) và `search`. |
| `POST` | `/campaigns` | Tạo campaign bằng multipart form; nhận tên, thời gian, slug/mô tả, `is_active` và banner tùy chọn. |
| `GET` | `/campaigns/{campaign_id}` | Trả chi tiết campaign, các slot và item, kèm thông tin `has_orders` ở campaign/slot. |
| `PATCH` | `/campaigns/{campaign_id}` | Cập nhật các trường campaign qua multipart form, banner tùy chọn. Campaign phải tạm ngưng trước khi sửa thông tin. Nếu đã có đơn thì không đổi được thời gian; khoảng thời gian mới phải bao phủ các slot đang có. |
| `DELETE` | `/campaigns/{campaign_id}` | Xóa campaign nếu chưa có đơn; service dọn Redis keys của item và banner trước khi xóa. |
| `POST` | `/campaigns/{campaign_id}/clone` | Tạo bản sao campaign cùng cấu hình slot/item từ payload; campaign, slot và item mới bắt đầu ở trạng thái tạm ngưng. |

Danh sách campaign nhận `period` như bộ lọc thời gian tính từ `start_at`/`end_at`; campaign không có trường trạng thái thời gian riêng trong model.

### Slot

| Method | Endpoint | Hành vi hiện tại |
|---|---|---|
| `POST` | `/campaigns/{campaign_id}/slots` | Tạo slot trong campaign. Thời gian slot phải nằm trong thời gian campaign và không chồng lấn slot khác cùng campaign. |
| `PATCH` | `/slots/{slot_id}` | Cập nhật slot. Slot phải tạm ngưng trước khi sửa thông tin; không thể đổi thời gian nếu slot đã có đơn. Thời gian cập nhật tiếp tục phải nằm trong campaign và không chồng lấn slot khác. |
| `DELETE` | `/slots/{slot_id}` | Xóa slot nếu chưa có item nào được bán. |
| `POST` | `/slots/{slot_id}/warmup` | Đồng bộ item đang bật trong slot đang bật và campaign đang bật lên Redis; trả số item được warm-up. |
| `PATCH` | `/slots/{slot_id}/items/active` | Bật hoặc tạm ngưng toàn bộ item thuộc slot. Kết quả gồm `total`, `changed`, `already_in_target`. |

`status` của slot trong response là trạng thái thời gian tính toán; `is_active` là trạng thái bật/tạm ngưng do quản trị điều khiển. Hai thông tin này độc lập.

### Item trong slot

| Method | Endpoint | Hành vi hiện tại |
|---|---|---|
| `POST` | `/slots/{slot_id}/items` | Thêm một hoặc nhiều item trong một request. Mỗi item cần `product_id`, `flash_quantity` và ít nhất một trong `flash_price` hoặc `discount_percent`; có thể đặt `limit_per_user`, `allow_cod`, `sort_order`, `is_active`. |
| `PATCH` | `/items/{item_id}` | Cập nhật giá/giảm giá, quota, giới hạn mỗi khách, COD, thứ tự hoặc `is_active`. Item phải tạm ngưng trước khi sửa các trường khác. Quota không được thấp hơn số đã bán hoặc vượt tồn kho khả dụng hiện tại. |
| `DELETE` | `/items/{item_id}` | Gỡ item nếu chưa phát sinh bán hàng. |

Khi thêm item, service kiểm tra sản phẩm tồn tại, không bị lặp trong slot và quota không vượt tồn kho sản phẩm. Nếu truyền `flash_price`, service tính phần trăm giảm tương ứng; nếu truyền `discount_percent`, service tính giá Flash Sale.

## 5. Đặc điểm dữ liệu hiện tại

- `flash_sale_campaigns`: tên, slug, mô tả, banner, thời gian, `is_active` và timestamps; có ràng buộc `end_at > start_at`.
- `flash_sale_slots`: campaign, tên slot, thời gian, `is_active`; có ràng buộc `end_at > start_at`.
- `flash_sale_items`: sản phẩm/slot, `flash_price`, `discount_percent`, `flash_quantity`, `flash_sold`, `limit_per_user`, `allow_cod`, `sort_order`, `is_active`. Một sản phẩm chỉ được xuất hiện một lần trong cùng slot.
- Response item bổ sung tên/ảnh sản phẩm, giá gốc và `remaining_quantity`.
- Chi tiết campaign và slot có `has_orders` để biểu diễn dữ liệu đơn hàng liên quan.

## 6. Các giới hạn thể hiện qua router hiện tại

- Router khách hàng chỉ khai báo hai endpoint đọc nêu ở mục 3; không có route công khai `GET /slots` trong router này.
- Router quản trị hiện không khai báo import CSV.
- Redis có endpoint warm-up và service tương ứng; router không khai báo cơ chế Redis Lua hay một lộ trình chuyển đổi Redis theo phase.
- Các quy tắc đặt hàng, thanh toán và hủy đơn thuộc các module tích hợp khác; hai router Flash Sale này không tự khai báo endpoint tạo đơn hoặc checkout.
