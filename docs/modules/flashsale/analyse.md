# Phân tích & Kế hoạch Triển khai Tính năng Flash Sale

> **Trạng thái**: Đã thống nhất yêu cầu nghiệp vụ & kiến trúc  
> **Phạm vi**: Database (PostgreSQL + Alembic), Backend (FastAPI + SQLAlchemy + lộ trình Redis), Frontend (Next.js 16 App Router), Kiểm thử (Pytest Concurrency & E2E)

---

## 1. Tổng quan & Quyết định Thiết kế

### 1.1. Mục tiêu
- Tăng doanh số ngắn hạn vào các dịp cuối tuần / lễ thông qua các khung giờ giới hạn thời gian và số lượng.
- Tạo hiệu ứng khan hiếm (FOMO) với đồng hồ đếm ngược, thanh tiến trình số lượng đã bán và giới hạn lượt mua mỗi khách hàng.
- Tái sử dụng tối đa hạ tầng hiện có: `Product`, `Cart`, `Order`, `OrderDetail`, `PaymentService` (COD & VNPAY).

### 1.2. Các quyết định đã thống nhất
| Hạng mục | Quyết định | Lý do |
|---|---|---|
| **Mô hình chiến dịch** | **Campaign → Time Slots → Flash Sale Items** | Một chiến dịch (vd: *Cuối tuần Siêu Sale*) có thể chia nhiều khung giờ (09h–12h, 12h–15h, 20h–22h). |
| **Quản lý tồn kho** | **Tách quota `flash_quantity` / `flash_sold`** | Kiểm soát đúng số suất Flash Sale (không vượt `Product.quantity`), đồng thời trừ/hoàn đồng bộ với `Product.quantity` & `Product.sold`. |
| **Định giá** | **Hỗ trợ nhập `flash_price` hoặc `% giảm`** | Linh hoạt cho Admin; lưu `flash_price` đã tính vào DB để truy vấn nhanh. |
| **Chống Overselling** | **Phase 1: PostgreSQL Lock (`FOR UPDATE`) + `limit_per_user`**<br>**Phase 2: Nâng cấp Redis (Lua Script)** | Phase 1 chạy ổn định ngay trên stack hiện tại; Phase 2 mở rộng chịu tải cao khi traffic tăng đột biến. |
| **Giỏ hàng & Thanh toán** | **Tích hợp Cart/Checkout + `allow_cod` theo deal + Timeout 15 phút** | Deal ngon có thể tắt `COD` (`allow_cod = false`), bắt buộc thanh toán online (VNPAY) trong **15 phút** (`payment_expires_at`). Quá hạn hệ thống tự hủy để nhả suất. |
| **Chống ngâm hàng (Anti-hoarding)** | **Hoàn kho nhưng vẫn tính `limit_per_user` nếu khách tự hủy / quá hạn** | Khi đơn bị hủy bởi `CUSTOMER` hoặc `PAYMENT_TIMEOUT`, suất được hoàn lại kho cho người khác mua, nhưng vẫn tính vào quota `limit_per_user` của user đó để chặn spam đặt-hủy-đặt lại. |
| **Giao diện (Frontend)** | **Home Section + `/flash-sale` + Product/Cart/Checkout + `/admin/flash-sale`** | Đủ luồng hiển thị cho khách hàng và công cụ vận hành cho Admin. |

---

## 2. Thiết kế Cơ sở dữ liệu (Database Schema)

### 2.1. Sơ đồ quan hệ (ERD)

```mermaid
erDiagram
    FLASH_SALE_CAMPAIGNS ||--o{ FLASH_SALE_SLOTS : "has many"
    FLASH_SALE_SLOTS ||--o{ FLASH_SALE_ITEMS : "contains"
    PRODUCTS ||--o{ FLASH_SALE_ITEMS : "participates in"
    FLASH_SALE_ITEMS ||--o{ ORDER_DETAILS : "referenced by"
    ORDERS ||--o{ ORDER_DETAILS : "has many"

    FLASH_SALE_CAMPAIGNS {
        int campaign_id PK
        string name
        string slug UK
        string description
        string banner_url
        string banner_public_id
        datetime start_at
        datetime end_at
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    FLASH_SALE_SLOTS {
        int slot_id PK
        int campaign_id FK
        string title
        datetime start_at
        datetime end_at
        boolean is_active
        datetime created_at
    }

    FLASH_SALE_ITEMS {
        int flash_sale_item_id PK
        int slot_id FK
        int product_id FK
        numeric flash_price
        int discount_percent
        int flash_quantity
        int flash_sold
        int limit_per_user
        boolean allow_cod
        int sort_order
        boolean is_active
    }

    ORDERS {
        string order_id PK
        datetime payment_expires_at
    }

    ORDER_DETAILS {
        int order_detail_id PK
        string order_id FK
        int product_id FK
        int flash_sale_item_id FK
        boolean is_flash_sale
        int quantity
        numeric price
    }
```

### 2.2. Chi tiết các bảng mới & chỉnh sửa

#### Bảng 1: `flash_sale_campaigns`
- `campaign_id` (`INTEGER`, PK, autoincrement)
- `name` (`VARCHAR(255)`, NOT NULL) — Tên chiến dịch (vd: *"Flash Sale Cuối Tuần 30/11"*)
- `slug` (`VARCHAR(255)`, UNIQUE, NOT NULL, index)
- `description` (`TEXT`, NULL)
- `banner_url` (`VARCHAR(500)`, NULL) — URL ảnh banner trên Cloudinary
- `banner_public_id` (`VARCHAR(255)`, NULL) — `public_id` trên Cloudinary để xóa/thay thế ảnh qua `MediaService`
- `start_at` (`TIMESTAMPTZ`, NOT NULL) — Thời gian bắt đầu chiến dịch (UTC)
- `end_at` (`TIMESTAMPTZ`, NOT NULL) — Thời gian kết thúc chiến dịch (UTC), `CHECK (end_at > start_at)`
- `is_active` (`BOOLEAN`, NOT NULL, default `true`)
- `created_at`, `updated_at` (`TIMESTAMPTZ`, NOT NULL)

> [!NOTE]
> **Tái sử dụng module Media ([media](file:///e:/Projects/shop-app-platform/backend/src/app/modules/media)) cho lưu trữ ảnh Banner:**
> - Thêm hằng số `FLASH_SALE = f"{BASE_FOLDER}flash-sales"` vào [cloudinary_folders.py](file:///e:/Projects/shop-app-platform/backend/src/app/modules/media/cloudinary_folders.py) (tương tự `BANNER`, `PRODUCT`, `POST`).
> - Khi Admin upload/cập nhật/xóa banner chiến dịch Flash Sale, gọi `MediaService.upload_image(file, folder=FLASH_SALE)` và `MediaService.delete_image(public_id=campaign.banner_public_id)` để dọn dẹp ảnh cũ trên Cloudinary, đồng bộ với pattern `image_src` + `image_public_id` của `Product`.

#### Bảng 2: `flash_sale_slots`
- `slot_id` (`INTEGER`, PK, autoincrement)
- `campaign_id` (`INTEGER`, FK -> `flash_sale_campaigns.campaign_id` ON DELETE CASCADE, NOT NULL, index)
- `title` (`VARCHAR(100)`, NULL) — Nhãn hiển thị ngắn (vd: *"09:00 - 12:00"*)
- `start_at` (`TIMESTAMPTZ`, NOT NULL, index)
- `end_at` (`TIMESTAMPTZ`, NOT NULL, index) — `CHECK (end_at > start_at)`
- `is_active` (`BOOLEAN`, NOT NULL, default `true`)
- `created_at` (`TIMESTAMPTZ`, NOT NULL)
- **Rule nghiệp vụ**: Các slot trong cùng hệ thống (hoặc cùng campaign) không được chồng lấn thời gian (`start_at`, `end_at`) nếu chứa cùng sản phẩm, và phải nằm trong `[campaign.start_at, campaign.end_at]`.

#### Bảng 3: `flash_sale_items`
- `flash_sale_item_id` (`INTEGER`, PK, autoincrement)
- `slot_id` (`INTEGER`, FK -> `flash_sale_slots.slot_id` ON DELETE CASCADE, NOT NULL, index)
- `product_id` (`INTEGER`, FK -> `products.product_id` ON DELETE RESTRICT, NOT NULL, index)
- `flash_price` (`NUMERIC(38, 2)`, NOT NULL) — `CHECK (flash_price > 0)`
- `discount_percent` (`INTEGER`, NULL) — Lưu % giảm hiển thị badge (vd: `45`)
- `flash_quantity` (`INTEGER`, NOT NULL) — Tổng suất bán trong khung giờ, `CHECK (flash_quantity > 0)`
- `flash_sold` (`INTEGER`, NOT NULL, default `0`) — Số suất đã bán, `CHECK (flash_sold >= 0 AND flash_sold <= flash_quantity)`
- `limit_per_user` (`INTEGER`, NOT NULL, default `1`) — Số lượng tối đa 1 user được mua trong slot này (`CHECK (limit_per_user >= 1)`)
- `allow_cod` (`BOOLEAN`, NOT NULL, default `false`) — Cho phép thanh toán COD hay bắt buộc thanh toán online (VNPAY) cho deal này
- `sort_order` (`INTEGER`, NOT NULL, default `0`)
- `is_active` (`BOOLEAN`, NOT NULL, default `true`)
- **Unique Constraint**: `UNIQUE (slot_id, product_id)` — Một sản phẩm chỉ xuất hiện 1 lần trong 1 khung giờ.

#### Chỉnh sửa bảng `orders` & `order_details` (Alembic Migration)
1. Bảng [`Order`](file:///e:/Projects/shop-app-platform/backend/src/app/modules/orders/model.py#L42-L238):
   - `payment_expires_at` (`TIMESTAMPTZ`, NULL, index) — Hạn chót thanh toán (set `now + 15 phút` cho đơn Flash Sale thanh toán online; `NULL` hoặc `24h` cho đơn thường).
2. Bảng [`OrderDetail`](file:///e:/Projects/shop-app-platform/backend/src/app/modules/orders/model.py#L241-L284):
   - `flash_sale_item_id` (`INTEGER`, FK -> `flash_sale_items.flash_sale_item_id` ON DELETE SET NULL, NULL, index)
   - `is_flash_sale` (`BOOLEAN`, NOT NULL, default `false`)

> [!IMPORTANT]
> Việc lưu `flash_sale_item_id` trực tiếp trên `order_details` giúp:
> 1. Truy vấn chính xác số lượng user đã mua trong slot (`SUM(quantity)` với `order.status != 'CANCELLED'`) để kiểm tra `limit_per_user`.
> 2. Hoàn lại đúng `flash_sold` khi đơn hàng bị hủy.
> 3. Thống kê doanh thu Flash Sale chính xác.

---

## 3. Luồng Nghiệp vụ & Thiết kế API (Backend)

### 3.1. Quy tắc tính giá ưu tiên (Effective Price)
Khi lấy thông tin sản phẩm (`Product` detail, `Cart`, `Checkout`, `OrderService`):
1. Kiểm tra có `FlashSaleItem` nào thuộc `slot` đang `ACTIVE` (`slot.start_at <= now < slot.end_at`, `slot.is_active = true`, `campaign.is_active = true`, `item.is_active = true`) và còn suất (`item.flash_sold < item.flash_quantity`) hay không.
2. Nếu **có** và user chưa vượt `limit_per_user`: áp dụng `flash_price`.
3. Nếu **không** (chưa đến giờ, hết giờ, hết suất, hoặc user đã mua đủ limit): quay về logic hiện tại của [`_determine_effective_price`](file:///e:/Projects/shop-app-platform/backend/src/app/modules/orders/services/order_service.py#L67-L71) (`Product.sale_price` > `Product.price`).

### 3.2. Luồng Đặt hàng & Chống Overselling

```mermaid
sequenceDiagram
    actor User
    participant API as FastAPI (OrderService)
    participant DB as PostgreSQL

    User->>API: POST /api/v1/orders (items)
    API->>DB: BEGIN TRANSACTION
    API->>DB: SELECT products FOR UPDATE (sort by product_id ASC)
    API->>DB: SELECT active flash_sale_items FOR UPDATE
    
    alt Sản phẩm đang trong Flash Sale & còn suất
        API->>DB: Kiểm tra `allow_cod` (nếu có item `allow_cod=false` mà chọn COD -> 400 FLASH_SALE_COD_NOT_ALLOWED)
        API->>DB: Check SUM(order_details.quantity) của user cho flash_sale_item_id (tính cả đơn `CUSTOMER` / `PAYMENT_TIMEOUT` hủy)
        alt user_bought + req_qty <= limit_per_user
            API->>DB: Atomic UPDATE flash_sale_items SET flash_sold = flash_sold + qty WHERE flash_sold + qty <= flash_quantity
            API->>DB: Atomic UPDATE products SET quantity = quantity - qty, sold = sold + qty WHERE quantity >= qty
            API->>DB: INSERT Order (payment_expires_at = now + 15p nếu online) + OrderDetail (price = flash_price, is_flash_sale = true)
        else Vượt limit_per_user
            API-->>User: 400 BadRequest (FLASH_SALE_LIMIT_EXCEEDED)
        end
    else Hết suất hoặc không thuộc Flash Sale
        Note over API,User: So sánh expected_price từ client với giá thường hiện tại.<br/>Nếu lệch giá (client tưởng vẫn còn giá Flash Sale) -> 409 Conflict để user xác nhận lại!
    end
    API->>DB: COMMIT
    API-->>User: 201 Created (OrderCreateResponse)
```

> [!WARNING]
> **Xử lý trường hợp tranh chấp giá ở giây cuối**: Nếu lúc user bấm "Đặt hàng", hệ thống vẫn còn hiển thị giá Flash Sale nhưng khi request tới server thì suất cuối cùng vừa hết, backend **không được âm thầm trừ tiền theo giá gốc**. Thay vào đó, `OrderService` kiểm tra chéo giá (hoặc cờ `allow_regular_price_fallback`) và trả về mã lỗi `409 Conflict` (`FLASH_SALE_SOLD_OUT_OR_EXPIRED`) để Frontend thông báo rõ cho khách hàng.

### 3.3. Quy tắc Hủy đơn, Timeout 15 phút & Chống Ngâm hàng
1. **Timeout thanh toán 15 phút (Auto-Cancel Scheduler + Lazy Check)**:
   - Khi đơn hàng có ít nhất 1 sản phẩm Flash Sale và chọn thanh toán online (`VNPAY`), `Order.payment_expires_at = now + 15 phút`.
   - **Background Scheduler** (chạy trong FastAPI `lifespan` mỗi 60 giây): Quét các đơn `status = PENDING`, `payment_status = PENDING`, `payment_expires_at < now`, thực hiện hủy tự động (`cancelled_by_type = SYSTEM`, `cancel_reason = PAYMENT_TIMEOUT`).
   - **Lazy Check** trong [`PaymentService.create_payment`](file:///e:/Projects/shop-app-platform/backend/src/app/modules/payments/service.py#L42-L100): Nếu user mở thanh toán khi `now > payment_expires_at`, hủy ngay và báo hết hạn.
2. **Hoàn suất & Chặn spam đặt-hủy (`limit_per_user`)**:
   - Khi đơn hàng chuyển sang `CANCELLED`: hoàn `Product.quantity += detail.quantity`, giảm `Product.sold -= detail.quantity`, và giảm `flash_sale_items.flash_sold = GREATEST(0, flash_sold - detail.quantity)` để nhả suất ngay cho khách hàng khác.
   - **Chống ngâm hàng**: Khi đếm số lượng đã mua của user cho `limit_per_user`, câu truy vấn tính tất cả đơn chưa hủy **VÀ** các đơn bị hủy bởi `CUSTOMER` hoặc `SYSTEM` (`PAYMENT_TIMEOUT`) — chỉ loại trừ đơn bị hủy bởi `ADMIN` / `SHOP_OWNER`. Nhờ đó, user không thể đặt rồi tự hủy (hoặc để quá hạn 15 phút) để lặp lại vòng lặp giữ hàng.
3. **Kiểm tra `allow_cod`**:
   - Nếu giỏ hàng thanh toán có **bất kỳ** sản phẩm Flash Sale nào có `allow_cod = false`, API Checkout & `OrderService.create_order` chỉ cho phép thanh toán online (`VNPAY`), từ chối `COD` với mã lỗi `FLASH_SALE_COD_NOT_ALLOWED`.

### 3.4. Danh sách API Endpoints (`/api/v1`)

#### A. Public / Customer APIs (`router.py` -> `/api/v1/flash-sales`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/flash-sales/active` | Lấy chiến dịch đang chạy kèm các khung giờ (`ACTIVE` + `UPCOMING` trong ngày) và top sản phẩm nổi bật (dùng cho Home Section). |
| `GET` | `/api/v1/flash-sales/slots` | Lấy danh sách các khung giờ sắp tới & đang diễn ra để render Tab trên trang `/flash-sale`. |
| `GET` | `/api/v1/flash-sales/slots/{slot_id}/items` | Lấy danh sách sản phẩm trong 1 khung giờ (phân trang, lọc theo category, trạng thái còn hàng). |
| `GET` | `/api/v1/products/{product_id}` *(Mở rộng)* | Bổ sung object `flash_sale` (nếu sản phẩm đang hoặc sắp tham gia Flash Sale gần nhất): `flash_sale_item_id`, `slot_id`, `status` (`ACTIVE`/`UPCOMING`), `start_at`, `end_at`, `flash_price`, `discount_percent`, `flash_quantity`, `flash_sold`, `limit_per_user`, `user_purchased_count`. |

#### B. Admin APIs (`admin_router.py` -> `/api/v1/admin/flash-sales`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/admin/flash-sales/campaigns` | Danh sách chiến dịch (phân trang, lọc trạng thái). |
| `POST` | `/api/v1/admin/flash-sales/campaigns` | Tạo chiến dịch mới. |
| `GET/PATCH/DELETE` | `/api/v1/admin/flash-sales/campaigns/{id}` | Chi tiết / Cập nhật / Xóa chiến dịch (chặn xóa nếu đã có đơn hàng). |
| `POST` | `/api/v1/admin/flash-sales/campaigns/{id}/slots` | Tạo khung giờ mới trong chiến dịch (validate không overlap thời gian). |
| `PATCH/DELETE` | `/api/v1/admin/flash-sales/slots/{slot_id}` | Sửa / Xóa khung giờ. |
| `POST` | `/api/v1/admin/flash-sales/slots/{slot_id}/items` | Thêm 1 hoặc nhiều sản phẩm vào khung giờ (validate `flash_quantity <= product.quantity`, `flash_price < product.price`). |
| `PATCH/DELETE` | `/api/v1/admin/flash-sales/items/{item_id}` | Sửa giá, quota (`flash_quantity >= flash_sold`), `limit_per_user`, hoặc gỡ sản phẩm khỏi khung giờ. |

---

## 4. Kiến trúc Mở rộng với Redis (Phase 2 — High Concurrency)

Để bạn dễ dàng tìm hiểu và áp dụng Redis vào hệ thống FastAPI + PostgreSQL khi lưu lượng truy cập Flash Sale tăng cao, dưới đây là thiết kế chuẩn công nghiệp:

### 4.1. Tại sao cần Redis cho Flash Sale?
- Khi có hàng nghìn request/giây cùng bấm "Mua", `SELECT ... FOR UPDATE` trên PostgreSQL sẽ tạo hàng đợi khóa (lock contention), làm chậm connection pool (`pool_size=10`).
- Redis xử lý đơn luồng (single-threaded) ở tốc độ bộ nhớ (in-memory) hàng chục nghìn ops/giây, giúp loại bỏ các request hết hàng ngay ở tầng ngoài trước khi chạm tới PostgreSQL.

### 4.2. Cấu trúc Key & Lua Script Atomic
1. **Warm-up Cache** (khi Admin kích hoạt hoặc trước giờ G 5 phút):
   - `fs:item:{item_id}:stock` = `flash_quantity - flash_sold` (TTL = thời gian còn lại của slot + 1h)
   - `fs:item:{item_id}:limit` = `limit_per_user`
   - `fs:item:{item_id}:users` (Redis Hash): field `user_id` -> số lượng đã mua
2. **Lua Script Check & Decrement** (chạy 1 lệnh nguyên tử trên Redis, không bao giờ race condition):
   ```lua
   -- KEYS[1]: fs:item:{id}:stock
   -- KEYS[2]: fs:item:{id}:users
   -- ARGV[1]: user_id, ARGV[2]: qty, ARGV[3]: limit_per_user
   local stock = tonumber(redis.call("GET", KEYS[1]) or "-1")
   if stock < tonumber(ARGV[2]) then
     return -1 -- Hết suất Flash Sale
   end
   local bought = tonumber(redis.call("HGET", KEYS[2], ARGV[1]) or "0")
   if bought + tonumber(ARGV[2]) > tonumber(ARGV[3]) then
     return -2 -- Vượt giới hạn mua của user
   end
   redis.call("DECRBY", KEYS[1], ARGV[2])
   redis.call("HINCRBY", KEYS[2], ARGV[1], ARGV[2])
   return 1 -- Thành công, cho phép đi tiếp xuống DB tạo Order
   ```
3. **Rollback & Fallback**:
   - Nếu bước tạo Order dưới PostgreSQL bị lỗi (vd: địa chỉ không hợp lệ, lỗi DB), backend gọi ngay lệnh `INCRBY` và `HINCRBY -qty` trên Redis để trả lại suất.
   - Nếu Redis gặp sự cố kết nối, hệ thống tự động fallback về luồng PostgreSQL `FOR UPDATE` (Circuit Breaker).
4. **Thư viện cần thêm khi triển khai Phase 2**: `redis[hiredis]>=5.0.0` trong `backend/pyproject.toml` + `REDIS_URL` trong `core/config.py`.

---

## 5. Kế hoạch Triển khai Giao diện (Frontend — Next.js 16)

Cấu trúc thư mục mới theo chuẩn feature-based của dự án: `frontend/src/features/flash-sale/` (`api/`, `types/`, `components/`, `hooks/`).

### 5.1. Các màn hình & Component cần xây dựng
1. **Shared Components**:
   - `CountdownTimer`: Đếm ngược `HH : MM : SS` tính theo `server_time` (tránh sai lệch đồng hồ máy client), tự động trigger refetch khi hết giờ.
   - `FlashSaleProgressBar`: Thanh tiến trình *"Đã bán X/Y"* hoặc *"Sắp cháy hàng"* khi tỷ lệ > 80%.
   - `FlashSaleBadge`: Nhãn `⚡ FLASH SALE -XX%` dùng chung cho Product Card, Product Detail, Cart.
2. **Trang chủ (`app/page.tsx`)**:
   - Thêm `HomeFlashSaleSection` ngay dưới Banner chính: hiển thị tiêu đề + `CountdownTimer` + danh sách ngang 5–8 sản phẩm nổi bật + nút *"Xem tất cả"*. Ẩn section nếu không có khung giờ nào đang/sắp chạy.
3. **Trang Flash Sale chuyên biệt (`app/flash-sale/page.tsx`)**:
   - Thanh Tab chuyển đổi giữa các khung giờ trong ngày (*Đang diễn ra* / *12:00 Sắp diễn ra* / *20:00 Sắp diễn ra*).
   - Lưới sản phẩm Flash Sale: hiển thị giá gốc gạch ngang, giá Flash Sale, thanh tiến trình đã bán, nút *"Mua ngay"* (hoặc *"Nhắc tôi"* / disabled nếu là khung giờ sắp diễn ra).
4. **Tích hợp Product Detail, Cart & Checkout**:
   - **Product Detail (`app/products/[id]`)**: Khối banner cam/đỏ nổi bật hiển thị giá Flash Sale, đồng hồ đếm ngược, số suất còn lại và ghi chú giới hạn mua (vd: *"Tối đa 1 sản phẩm/khách hàng"*).
   - **Cart (`app/user/cart`) & Checkout (`app/checkout`)**: Tự động nhận diện `flash_sale` từ API, hiển thị tag giá Flash Sale, validate số lượng tối đa ngay trên UI và xử lý thông báo rõ ràng nếu API trả về `409 Conflict` (hết suất lúc đặt đơn).
5. **Trang Quản trị Admin (`app/admin/flash-sale/page.tsx`)**:
   - Danh sách Chiến dịch (Tạo / Sửa / Bật-Tắt / Xóa).
   - Quản lý Khung giờ (Time Slots) theo từng chiến dịch.
   - Modal chọn Sản phẩm vào khung giờ: nhập `flash_price` (hoặc `% giảm` tự tính giá), `flash_quantity` (hiển thị tồn kho gốc bên cạnh để không nhập quá), `limit_per_user`.

---

## 6. Lộ trình Thực hiện Theo Giai đoạn (Phased Roadmap)

1. **Giai đoạn 1 — Database & Backend Core**:
   - Tạo models `flash_sale_campaigns`, `flash_sale_slots`, `flash_sale_items` trong `backend/src/app/modules/flash_sales/`.
   - Cập nhật `OrderDetail` model + tạo & chạy Alembic migration.
   - Xây dựng `FlashSaleRepository`, `FlashSaleService`, `AdminFlashSaleRouter`, `PublicFlashSaleRouter` và đăng ký vào `api_v1_router`.
2. **Giai đoạn 2 — Tích hợp Order, Cart & Product**:
   - Cập nhật `Product` response schema/service để trả kèm thông tin `flash_sale` active/upcoming.
   - Cập nhật `CartService`, `CheckoutService`, `OrderService` (xử lý giá ưu tiên, `FOR UPDATE` lock, kiểm tra `limit_per_user`, hoàn `flash_sold` khi hủy đơn).
3. **Giai đoạn 3 — Frontend Customer & Admin**:
   - Xây dựng `features/flash-sale/` + `CountdownTimer`.
   - Tích hợp Home Section, `/flash-sale`, Product Detail, Cart/Checkout, và `/admin/flash-sale`.
4. **Giai đoạn 4 — Kiểm thử & Tối ưu Redis (Optional Phase 2)**:
   - Viết & chạy bộ test Pytest (Unit + Concurrency).
   - Kiểm thử Frontend build & E2E flow.
   - Tích hợp Redis Lua Script nếu cần benchmark chịu tải cao.

---

## 7. Kế hoạch Kiểm thử (Testing & Verification)

### 7.1. Backend Automated Tests (`pytest`)
- **Unit Tests**:
  - Tính `flash_price` từ `discount_percent` và validate biên (`flash_price < price`, `flash_quantity <= product.quantity`).
  - Kiểm tra overlap thời gian giữa các `TimeSlot`.
  - Rule tính giá ưu tiên (`ACTIVE` + còn suất + chưa quá limit -> `flash_price`; ngược lại -> `sale_price` / `price`).
- **Integration Tests**:
  - Full flow: Admin tạo Campaign -> Slot -> Item -> User xem Product -> Checkout -> Create Order -> `flash_sold` tăng & `Product.quantity` giảm.
  - Hủy đơn hàng: `OrderStatus.CANCELLED` -> `flash_sold` giảm & `Product.quantity` tăng lại.
  - Vượt `limit_per_user`: User mua 1 cái (limit=1) thành công, mua cái thứ 2 bị chặn `400 BadRequest`.
- **Concurrency / Race Condition Tests**:
  - Dùng `concurrent.futures.ThreadPoolExecutor` bắn đồng thời **20 request `create_order`** vào cùng 1 sản phẩm có `flash_quantity = 5`.
  - **Kỳ vọng**: Đúng 5 request thành công (`201`), 15 request thất bại (`409` hoặc `400`), `flash_sold == 5` (không bao giờ > 5), `Product.quantity` trừ đúng 5.

### 7.2. Frontend & E2E Verification
- Chạy `pnpm lint` và `pnpm build` trong `frontend/` đảm bảo không lỗi TypeScript/ESLint.
- Kiểm thử thủ công trên trình duyệt:
  - Tạo chiến dịch & khung giờ trên `/admin/flash-sale`.
  - Kiểm tra đồng hồ đếm ngược và chuyển trạng thái tự động khi hết giờ trên Trang chủ và `/flash-sale`.
  - Đặt hàng thành công với giá Flash Sale, thanh toán COD/VNPAY, thử hủy đơn và kiểm tra suất được hoàn lại.
