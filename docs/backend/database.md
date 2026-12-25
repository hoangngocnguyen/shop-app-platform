# Thiết kế cơ sở dữ liệu Shop4U

PostgreSQL 17 lưu dữ liệu nghiệp vụ. Khi chạy `alembic upgrade head` trên database trống, Alembic tạo 26 bảng nghiệp vụ và bảng theo dõi phiên bản `alembic_version`. Danh mục dưới đây mô tả các model ORM. [Hướng dẫn thiết lập](../development/setup.md).

Mỗi đường nối ghi tên cột khóa ngoại của bảng con. Vạch đứng biểu thị một, vòng tròn biểu thị tùy chọn và chân quạ biểu thị nhiều. Các bảng liệt kê khóa chính (PK), khóa ngoại (FK), ràng buộc duy nhất và điều kiện kiểm tra trong ORM.

## Tài khoản và địa chỉ

```mermaid
erDiagram
    roles {
        int id PK
    }
    users {
        uuid user_id PK
    }
    roles ||--o{ users : "role_id"
    shipping_addresses {
        int id PK
    }
    provinces ||--o{ shipping_addresses : "province_code"
    users ||--o{ shipping_addresses : "user_id"
    wards ||--o{ shipping_addresses : "ward_code"
    administrative_regions {
        int id PK
    }
    administrative_units {
        int id PK
    }
    provinces {
        string code PK
    }
    administrative_units |o--o{ provinces : "administrative_unit_id"
    wards {
        string code PK
    }
    administrative_units |o--o{ wards : "administrative_unit_id"
    provinces |o--o{ wards : "province_code"
    vn_provinces_metadata {
        string dataset_version PK
    }
```

| Bảng và mục đích                                          | PK                  | FK và ràng buộc                                                                                                    |
| -------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `roles` — Vai trò và mã phân quyền                     | `id`              | Duy nhất: `code`                                                                                                   |
| `users` — Hồ sơ liên kết danh tính Supabase            | `user_id`         | `role_id` → `roles.id`Duy nhất: `auth_user_id`Duy nhất: `email`Duy nhất: `phone`Duy nhất: `username` |
| `shipping_addresses` — Sổ địa chỉ nhận hàng           | `id`              | `province_code` → `provinces.codeuser_id` → `users.user_idward_code` → `wards.code`                        |
| `administrative_regions` — Danh mục vùng hành chính     | `id`              | —                                                                                                                    |
| `administrative_units` — Loại đơn vị hành chính       | `id`              | —                                                                                                                    |
| `provinces` — Danh mục tỉnh, thành                       | `code`            | `administrative_unit_id` → `administrative_units.id`                                                             |
| `wards` — Danh mục phường, xã                           | `code`            | `administrative_unit_id` → `administrative_units.idprovince_code` → `provinces.code`                          |
| `vn_provinces_metadata` — Phiên bản dữ liệu địa giới | `dataset_version` | —                                                                                                                    |

## Danh mục, nội dung và kho

```mermaid
erDiagram
    categories {
        int category_id PK
    }
    categories |o--o{ categories : "parent_id"
    products {
        int product_id PK
    }
    categories ||--o{ products : "category_id"
    stock_receipts {
        int receipt_id PK
    }
    stock_receipt_items {
        int item_id PK
    }
    products ||--o{ stock_receipt_items : "product_id"
    stock_receipts ||--o{ stock_receipt_items : "receipt_id"
    product_embeddings {
        int id PK
    }
    products ||--o| product_embeddings : "product_id"
    topics {
        int id PK
    }
    posts {
        int id PK
    }
    users ||--o{ posts : "author_id"
    topics |o--o{ posts : "topic_id"
    banners {
        int id PK
    }
```

| Bảng và mục đích                                                  | PK              | FK và ràng buộc                                                                                                                                                                                            |
| ---------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `categories` — Cây danh mục sản phẩm                            | `category_id` | `parent_id` → `categories.category_id`Duy nhất: `category_name`Duy nhất: `slug`                                                                                                                    |
| `products` — Giá bán và tồn kho                                 | `product_id`  | `category_id` → `categories.category_id`                                                                                                                                                                 |
| `stock_receipts` — Phiếu nhập và tổng giá trị                 | `receipt_id`  | Duy nhất: `receipt_code`                                                                                                                                                                                   |
| `stock_receipt_items` — Số lượng và đơn giá nhập            | `item_id`     | `product_id` → `products.product_idreceipt_id` → `stock_receipts.receipt_id`Duy nhất: `receipt_id, product_id`Kiểm tra: `import_price >= 0`Kiểm tra: `quantity > 0`                          |
| `product_embeddings` — Dữ liệu tìm kiếm sản phẩm cho trợ lý | `id`          | `product_id` → `products.product_id`Duy nhất: `product_id`                                                                                                                                            |
| `topics` — Chủ đề bài viết                                     | `id`          | Duy nhất: `slug`Kiểm tra: `type IN ('CATEGORY', 'TAG')`                                                                                                                                                 |
| `posts` — Nội dung và tác giả                                   | `id`          | `author_id` → `users.user_idtopic_id` → `topics.id`Duy nhất: `slug`Kiểm tra: `status IN ('DRAFT', 'PENDING', 'PUBLISHED', 'ARCHIVED')`                                                          |
| `banners` — Banner hiển thị                                       | `id`          | Kiểm tra: `position IN ('home_hero', 'home_banner_grid', 'category_top', 'popup')`Kiểm tra: `priority BETWEEN 0 AND 9999`Kiểm tra: `start_time IS NULL OR end_time IS NULL OR end_time > start_time` |

## Giỏ hàng, đơn và giao nhận

```mermaid
erDiagram
    carts {
        int cart_id PK
    }
    users ||--o| carts : "user_id"
    cart_items {
        int cart_item_id PK
    }
    carts ||--o{ cart_items : "cart_id"
    products ||--o{ cart_items : "product_id"
    orders {
        string order_id PK
    }
    shipping_addresses |o--o{ orders : "address_id"
    users |o--o{ orders : "shipper_id"
    users ||--o{ orders : "user_id"
    order_details {
        int order_detail_id PK
    }
    flash_sale_items |o--o{ order_details : "flash_sale_item_id"
    orders ||--o{ order_details : "order_id"
    products ||--o{ order_details : "product_id"
    order_logs {
        int id PK
    }
    orders ||--o{ order_logs : "order_id"
    users |o--o{ order_logs : "user_id"
    reviews {
        int review_id PK
    }
    order_details ||--o| reviews : "order_item_id"
    products ||--o{ reviews : "product_id"
    users ||--o{ reviews : "user_id"
    shipper {
        int shipper_id PK
    }
```

| Bảng và mục đích                                             | PK                  | FK và ràng buộc                                                                                                                                  |
| ----------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `carts` — Giỏ hàng của khách                               | `cart_id`         | `user_id` → `users.user_id`Duy nhất: `user_id`                                                                                              |
| `cart_items` — Sản phẩm và số lượng trong giỏ           | `cart_item_id`    | `cart_id` → `carts.cart_idproduct_id` → `products.product_id`                                                                               |
| `orders` — Đơn hàng, giao nhận và thanh toán             | `order_id`        | `address_id` → `shipping_addresses.idshipper_id` → `users.user_iduser_id` → `users.user_id`                                              |
| `order_details` — Giá và số lượng lúc mua                | `order_detail_id` | `flash_sale_item_id` → `flash_sale_items.flash_sale_item_idorder_id` → `orders.order_idproduct_id` → `products.product_id`               |
| `order_logs` — Nhật ký sự kiện của đơn                  | `id`              | `order_id` → `orders.order_iduser_id` → `users.user_id`                                                                                     |
| `reviews` — Đánh giá theo dòng đơn                       | `review_id`       | `order_item_id` → `order_details.order_detail_idproduct_id` → `products.product_iduser_id` → `users.user_id`Duy nhất: `order_item_id` |
| `shipper` — Danh mục nhân viên hoặc đơn vị vận chuyển | `shipper_id`      | —                                                                                                                                                  |

## Flash Sale

```mermaid
erDiagram
    flash_sale_campaigns {
        int campaign_id PK
    }
    flash_sale_slots {
        int slot_id PK
    }
    flash_sale_campaigns ||--o{ flash_sale_slots : "campaign_id"
    flash_sale_items {
        int flash_sale_item_id PK
    }
    products ||--o{ flash_sale_items : "product_id"
    flash_sale_slots ||--o{ flash_sale_items : "slot_id"
```

| Bảng và mục đích                                                  | PK                     | FK và ràng buộc                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flash_sale_campaigns` — Chương trình khuyến mãi               | `campaign_id`        | Duy nhất: `slug`Kiểm tra: `end_at > start_at`                                                                                                                                                                                                                                |
| `flash_sale_slots` — Khung giờ của chương trình                | `slot_id`            | `campaign_id` → `flash_sale_campaigns.campaign_id`Kiểm tra: `end_at > start_at`                                                                                                                                                                                            |
| `flash_sale_items` — Sản phẩm, giá và hạn mức theo khung giờ | `flash_sale_item_id` | `product_id` → `products.product_idslot_id` → `flash_sale_slots.slot_id`Duy nhất: `slot_id, product_id`Kiểm tra: `limit_per_user >= 1`Kiểm tra: `flash_price > 0`Kiểm tra: `flash_quantity > 0`Kiểm tra: `flash_sold >= 0 AND flash_sold <= flash_quantity` |

## Đọc dữ liệu một đơn hàng

- `orders.user_id` xác định khách mua. Các cột `shipping_*` lưu thông tin người nhận và địa chỉ tại lúc đặt. `orders.shipper_id` tham chiếu tài khoản người giao trong `users`. Bảng `shipper` có khóa số nguyên riêng.
- `order_details` lưu giá và số lượng lúc đặt. Tồn hiện tại ở `products.quantity`. Hạn mức khuyến mãi theo khung giờ ở `flash_sale_items`. Các dòng giỏ đã chọn được xóa khi giao dịch tạo đơn từ giỏ thành công.
- `orders.status` nhận PENDING, PROCESSING, SHIPPING, DELIVERED, COMPLETED, CANCELLED hoặc RETURNED. Trạng thái thanh toán `payment_status` nhận PENDING, PAID, FAILED hoặc REFUNDED. Tra các sự kiện trong `order_logs`.

## Khi cập nhật schema

Import model mới vào [môi trường Alembic](../../backend/alembic/env.py), kiểm tra migration sinh ra và thử nâng cấp trên database riêng. [Hướng dẫn lệnh backend](instruction.md).
