# Kế hoạch Đồng bộ Giá Flash Sale

## 1. Quy tắc Nghiệp vụ & Giá (Single Source of Truth)

### 1.1. Nguyên tắc định giá
- **Giá niêm yết (`price`):** Là mốc tham chiếu duy nhất cho cả giá khuyến mãi thường (`sale_price`) và giá Flash Sale (`flash_price`).
- **Điều kiện hợp lệ của Flash Sale:** Bắt buộc `0 < flash_price < price`. Không so sánh với `sale_price` và **không sử dụng** cờ ngoại lệ. Phần trăm giảm giá Flash Sale tiếp tục tính trên `price`.
- **Thứ tự ưu tiên xác định giá hiệu lực (`effective_price`):**
  1. **Flash Sale (`flash_price`):** Khi sản phẩm thuộc slot đang `active` + còn tồn kho (`stock > 0`) + còn quota tổng (`remaining_quantity > 0`) + thỏa mãn hạn mức cá nhân (`user_purchased_count + requested_qty <= limit_per_user`).
  2. **Khuyến mãi thường (`sale_price`):** Khi không đủ điều kiện Flash Sale và sản phẩm có `sale_price`.
  3. **Giá niêm yết (`price`):** Các trường hợp còn lại.
- **Giá so sánh (gạch ngang):** Luôn hiển thị `price` khi áp dụng `flash_price` hoặc `sale_price`.

### 1.2. Phạm vi áp dụng & Xử lý hạn mức
- **Trang danh sách (`GET /products`):** Hoàn toàn công khai (Public). Tạo subquery chứa tối đa một Flash Sale item hợp lệ cho mỗi product, `LEFT JOIN` vào product query rồi tính `effective_price` trước khi filter/sort và phân trang. Điều kiện gồm campaign/slot/item đang bật, slot chưa kết thúc, product còn tồn kho và quota Flash Sale còn lại. Bỏ qua hạn mức cá nhân trên danh sách; nếu không có deal hợp lệ thì dùng `sale_price ?? price`. Trả kèm object `flash_sale` của item đã join.
- **Trang chi tiết sản phẩm, Giỏ hàng & Checkout:** Áp dụng kiểm tra đầy đủ theo user đăng nhập.
- **Quy tắc vượt số lượng / hết lượt mua:** Nếu user đã hết hạn mức cá nhân hoặc đặt `requested_qty` lớn hơn quota/hạn mức còn lại, **toàn bộ dòng hàng** tự động chuyển về giá thường (`sale_price ?? price`) và trả kèm mã lý do để hiển thị thông báo minh bạch cho người dùng.

---

## 2. Kế hoạch Triển khai Backend & Dữ liệu

### 2.1. Database & Migration
- **Giữ nguyên cấu trúc bảng:** Không thêm cột `is_flash_sale`, `flash_price` vào bảng `products`; không thêm cột ngoại lệ vào `flash_sale_items`.
- **Rà soát dữ liệu cũ:** Chạy query kiểm tra các item đang `active`/`upcoming` có `flash_price >= products.price` để thông báo Admin điều chỉnh (không tự động ngắt campaign đang chạy).

### 2.2. Validation (Flash Sale & Product)
- **Tạo / Sửa / Nhân bản `FlashSaleItem`:** Validate cứng `flash_price < product.price`. Từ chối lưu nếu vi phạm.
- **Cập nhật giá `Product`:**
  - Cho phép sửa `sale_price` tự do, không chặn dù thấp hơn `flash_price`.
  - Chặn giảm `price` (giá niêm yết) nếu làm `price <= flash_price` của một `FlashSaleItem` đang `active` hoặc `upcoming`; lỗi trả về chỉ rõ item bị ảnh hưởng.

### 2.3. Pricing Service Dùng Chung
Xây dựng một helper/service trung tâm nhận đầu vào `(product, active_flash_sale_item, user_context, requested_qty)` và trả về cấu trúc thống nhất:
- `effective_price`: Giá bán cuối cùng được áp dụng.
- `original_price`: Giá gốc (`product.price`) dùng làm giá gạch ngang.
- `discount_percent`: Phần trăm giảm tính theo `original_price`.
- `is_flash_sale_applied`: `boolean` cho biết giá Flash Sale có đang thực sự được áp dụng hay không.
- `fallback_reason`: Nullable enum (`USER_LIMIT_REACHED`, `EXCEEDS_USER_LIMIT`, `EXCEEDS_QUOTA`, `OUT_OF_STOCK`, `INACTIVE_SLOT`) giải thích lý do quay về giá thường.

### 2.4. Cập nhật các API Endpoints
- **`GET /products` (Danh sách, Lọc & Sắp xếp):**
  - Tính `effective_price` công khai (bỏ qua `user_context`) để tận dụng cache và đảm bảo Filter/Sort theo khoảng giá hoạt động chính xác.
  - Trả về thêm `effective_price` và object `flash_sale` nullable (`status`, `flash_sale_item_id`, `flash_price`, `remaining_quantity`, `limit_per_user`).
- **API Chi tiết sản phẩm (`GET /products/:id`):**
  - Chấp nhận token đăng nhập tùy chọn (Optional Auth).
  - Nếu có user: Đếm tổng số lượng sản phẩm này user đã mua trong slot hiện tại (tính tất cả đơn hàng có trạng thái khác `cancelled` và `failed`).
  - Dùng Pricing Service để trả về `effective_price`, `user_purchased_count`, `eligible` và `fallback_reason` (nếu user đã hết lượt).
- **API Giỏ hàng, Checkout Preview & Tạo đơn hàng:**
  - Dùng chung Pricing Service với `requested_qty` thực tế của dòng hàng.
  - Tại bước tạo đơn hàng (Checkout): Khóa/kiểm tra lại điều kiện tồn kho, quota tổng và hạn mức user ngay trong transaction; lưu snapshot giá đã xác thực vào `order_items`.

---

## 3. Kế hoạch Triển khai Admin & Storefront

### 3.1. Giao diện Admin (Quản lý Flash Sale)
- **Picker & Danh sách sản phẩm trong Flash Sale:** Hiển thị cả **Giá niêm yết (`price`)** và **Giá khuyến mãi thường (`sale_price`)** để Admin tham khảo.
- **Tính giá & Validate:** Tự động tính `flash_price` theo `% giảm` dựa trên `price`. Hiển thị cảnh báo lỗi và chặn nút Lưu nếu `flash_price >= price`.

### 3.2. Giao diện Storefront
- **ProductCard (Trang chủ / Danh mục):**
  - Hiển thị `effective_price` làm giá chính, `original_price` làm giá gạch ngang.
  - Gắn badge Flash Sale và thanh tiến trình quota dựa trên `flash_sale` công khai từ API danh sách.
- **Trang Chi tiết sản phẩm:**
  - Hiển thị `effective_price` từ API chi tiết.
  - Nếu `fallback_reason === "USER_LIMIT_REACHED"`: Hiển thị giá thường (`sale_price ?? price`) kèm thông báo giải thích: *"Bạn đã sử dụng hết lượt mua ưu đãi Flash Sale cho sản phẩm này. Giá hiện tại áp dụng theo khuyến mãi thường."*
- **Giỏ hàng & Checkout:**
  - Hiển thị giá theo từng dòng hàng.
  - Nếu `fallback_reason` thuộc nhóm vượt hạn mức/quota (`EXCEEDS_USER_LIMIT`, `USER_LIMIT_REACHED`, `EXCEEDS_QUOTA`): Hiển thị cảnh báo ngay dưới dòng sản phẩm giải thích lý do toàn bộ số lượng đang áp dụng giá thường.

---

## 4. Kế hoạch Kiểm thử & Nghiệm thu (QA Checklist)

- [ ] **Unit Test Pricing Service:** Đảm bảo thứ tự ưu tiên `flash_price` $\rightarrow$ `sale_price` $\rightarrow$ `price` và trả đúng `fallback_reason` cho mọi kịch bản.
- [ ] **Validation:**
  - Chặn tạo/sửa item Flash Sale có `flash_price >= price`.
  - Cho phép sửa `sale_price` của Product tự do mà không gây lỗi xung đột với Flash Sale.
  - Chặn sửa `price` của Product thấp hơn hoặc bằng `flash_price` đang `active`/`upcoming`.
- [ ] **Đồng bộ Danh sách & Filter/Sort:** `GET /products` trả về đúng `effective_price` công khai; lọc khoảng giá và sắp xếp giá khớp 100% với giá hiển thị trên Card.
- [ ] **Trải nghiệm Hết lượt mua:**
  - Khách chưa đăng nhập thấy giá Flash Sale ở danh sách và trang chi tiết.
  - User đã mua hết `limit_per_user` (tính cả đơn `pending`/`processing`) thấy giá quay về `sale_price ?? price` kèm thông báo lý do tại Trang chi tiết và Giỏ hàng.
- [ ] **Checkout & Concurrency:**
  - Thêm vào giỏ số lượng vượt `limit_per_user` hoặc `remaining_quantity` $\rightarrow$ toàn bộ dòng hàng tính theo `sale_price ?? price`.
  - Hai user cùng đặt suất cuối cùng của Flash Sale $\rightarrow$ chỉ 1 đơn chốt thành công với `flash_price`, đơn còn lại báo cập nhật giá trước khi hoàn tất.

---

## 5. Phương án Triển khai theo File (Đề xuất để Confirm)

### 5.1. File sẽ tạo

- `backend/src/app/modules/flash_sales/pricing.py`: Hàm dùng chung nhận product, Flash Sale item, user đã mua bao nhiêu và số lượng yêu cầu; trả `effective_price`, `original_price`, `discount_percent`, `is_flash_sale_applied` và `fallback_reason`. Không tạo model, cột DB hoặc migration mới.

### 5.2. File Backend sẽ sửa

- `backend/src/app/modules/flash_sales/service.py` và `backend/src/app/modules/flash_sales/admin_router.py`: Dùng `product.price` làm mốc validate `flash_price < price`; thêm API ứng viên sản phẩm theo slot, trả thông tin conflict để picker hiển thị.
- `backend/src/app/modules/products/service.py` và `backend/src/app/modules/products/router.py`: Danh sách vẫn public. Dùng subquery chỉ lấy một Flash Sale item hợp lệ cho mỗi product, `LEFT JOIN` vào product query, rồi tính `effective_price = COALESCE(flash_price, sale_price, price)` để filter/sort trước phân trang. Response map cùng item đã join thành object `flash_sale`; không cần query Flash Sale lần hai cho trang đó. Chi tiết nhận optional auth để trả trạng thái đã hết lượt và `fallback_reason`.
- `backend/src/app/modules/products/schema.py`: Bổ sung các trường giá hiệu lực và Flash Sale vào response public dùng chung cho list và detail.
- `backend/src/app/modules/carts/service.py` và `backend/src/app/modules/carts/schema.py`: Tính theo user và quantity trong giỏ; trả `fallback_reason` khi dòng hàng quay về giá thường.
- `backend/src/app/modules/orders/services/checkout_service.py`, `backend/src/app/modules/orders/services/order_service.py` và `backend/src/app/modules/orders/schemas/checkout_schema.py`: Dùng pricing helper ở preview và xác nhận đơn; khi chốt đơn khóa/kiểm tra lại quota, tồn kho và giới hạn user trong transaction. Sửa truy vấn `get_user_purchased_count` trong `backend/src/app/modules/flash_sales/repository.py` theo quy tắc đếm đơn đã chốt tại mục 2.4.
- `backend/src/app/modules/products/service.py`: Khi cập nhật `Product.price`, chặn nếu làm giá Flash Sale active/upcoming không còn nhỏ hơn giá niêm yết; cập nhật `sale_price` không bị chặn.

### 5.3. File Frontend sẽ sửa

- `frontend/src/features/products/types/index.ts`, `ProductCard.tsx` và `ProductInfo.tsx`: Dùng `effective_price`; dùng `price` làm giá gạch ngang; hiển thị badge/progress và lý do hết lượt theo response.
- `frontend/src/features/cart/types/index.ts` và `frontend/src/features/cart/components/CartItemRow.tsx`: Hiển thị giá từng dòng và cảnh báo theo `fallback_reason`.
- `frontend/src/features/orders/types/index.ts` và `frontend/src/app/checkout/page.tsx`: Hiển thị giá preview và thông báo khi giá quay về thường do quota/hạn mức.
- `frontend/src/features/flash-sale/api/flashSaleApi.ts`, `frontend/src/features/flash-sale/components/admin/campaigns/FlashSaleCampaignWorkspace.tsx`, `frontend/src/features/flash-sale/components/admin/products/ProductPicker.tsx` và `ProductOptionItem.tsx`: Tải danh sách ứng viên theo slot; khóa sản phẩm trùng lịch và hiển thị campaign/slot/giờ/giá Flash Sale xung đột, có link đến campaign.
- `frontend/src/features/flash-sale/components/admin/products/SelectedProductItem.tsx`, `AddFlashSaleItemModal.tsx` và `EditFlashSaleItemModal.tsx`: Cho admin xem `price` cùng `sale_price`, preview giá Flash Sale và chặn lưu khi `flash_price >= price`.

### 5.4. Kiểm thử dự kiến

- Bổ sung vào `backend/tests/test_flash_sale.py`, `test_category_product_apis.py` và `test_order_cart_checkout.py`: quy tắc giá, response danh sách/chi tiết, fallback reason, cập nhật giá niêm yết, quota/hạn mức và cạnh tranh suất cuối.
- Chạy test backend liên quan và frontend lint/type-check sau khi triển khai; không cần migration vì không đổi cấu trúc bảng.

### 5.5. Điểm cần Confirm trước khi sửa code

- **Truy vấn & Chống trùng dòng (`GET /products`):** Dùng `LEFT JOIN` với derived subquery lọc các `FlashSaleItem` có `campaign`, `slot`, `item` cùng trạng thái `active`, đang trong khung giờ chạy (`slot.start_at <= NOW() AND slot.end_at > NOW()`), còn quota (`remaining_quantity > 0`), sản phẩm còn tồn kho (`Product.stock > 0`) và `flash_price < Product.price`. Subquery dùng `ROW_NUMBER()` chọn tối đa 1 item cho mỗi `product_id` theo thứ tự `slot.start_at ASC, flash_sale_item_id ASC` để đảm bảo không nhân đôi dòng và không làm lệch phân trang.
- **Tách bạch Public & Cá nhân hóa:** Dùng cùng điều kiện lọc trên và gọi qua `pricing.py` để tạo `effective_price` cùng object `flash_sale` trong response. API danh sách (`GET /products`) bỏ qua `user_context` (hiển thị giá công khai); API chi tiết sản phẩm, giỏ hàng và checkout kiểm tra đầy đủ hạn mức cá nhân (`limit_per_user` vs số lượng đã mua).
- **Filter & Sort theo giá hiệu lực:** Áp dụng biểu thức `COALESCE(active_fs.flash_price, Product.sale_price, Product.price)` trực tiếp trong mệnh đề `WHERE` và `ORDER BY` của SQL trước `LIMIT/OFFSET`, đảm bảo kết quả lọc khoảng giá và thứ tự sắp xếp khớp với giá hiển thị trên giao diện. Không thêm cột vào bảng `products` hay tạo migration mới.

### 5.6. Chống trùng lịch sản phẩm

- Trong model hiện tại không có trạng thái `draft`, `scheduled` hoặc `cancelled` riêng. Campaign, slot và item đều có `is_active`; một item chiếm lịch khi **cả ba cờ đều bật** và slot chưa kết thúc (`slot.end_at > now`). `UPCOMING`/`ACTIVE`/`ENDED` được tính từ giờ slot. Campaign inactive được soạn tự do; slot inactive hoặc item inactive cũng không chiếm lịch.
- Thêm một checker dùng chung trong `FlashSaleRepository`, nhận `product_ids`, khoảng thời gian và slot cần loại trừ. Hàm tìm các Flash Sale item khác cùng sản phẩm có campaign/slot/item đang bật, còn trong thời gian, và khung giờ giao nhau (`existing_start < candidate_end AND existing_end > candidate_start`). Trả chi tiết product, campaign, slot, thời gian và `flash_price`.
- Chặn thêm hoặc thay đổi sản phẩm trong slot đang bật nếu campaign cũng active và có conflict. Cho phép thêm/sửa/nhân bản tự do trong campaign inactive hoặc slot inactive; kiểm tra lại khi campaign, slot hoặc item được bật. Khi chuyển campaign inactive → active, rà soát tất cả slot/item được bật, gồm conflict nội bộ giữa các slot và conflict với campaign active khác; lỗi trả HTTP 409 cùng danh sách chi tiết.
- Khi đổi giờ slot thuộc campaign active, kiểm tra lịch mới trước khi lưu nếu slot đang bật. Hiện API yêu cầu tắt slot trước khi sửa giờ; theo quy tắc mới, slot đang tắt được đổi giờ tự do và sẽ được kiểm tra lại khi bật. Khi bật slot hoặc item riêng lẻ/hàng loạt, kiểm tra tất cả sản phẩm sẽ được kích hoạt trước khi commit.
- Picker gọi `GET /admin/flash-sales/slots/{slot_id}/product-candidates` (có phân trang và tìm theo tên); server tự lấy giờ slot và trạng thái campaign/slot, không nhận khoảng giờ do client tự gửi. Mỗi dòng trả dữ liệu product, `available_to_add` và danh sách `schedule_conflicts` (`campaign_id/name`, `slot_id/title`, `start_at/end_at`, `flash_price`). Khi campaign hoặc slot đích inactive thì vẫn cho thêm tự do; khi cả hai bật, sản phẩm xung đột bị vô hiệu hóa, hiện badge “Đang chạy Flash Sale” cùng popover/link đến campaign.
- Khóa các dòng `Product` theo `product_id` tăng dần, kiểm tra conflict và cập nhật trạng thái/lịch trong cùng transaction tại mọi thao tác có thể làm lịch active. Nếu có conflict, rollback toàn bộ thay đổi. Không thêm cột hoặc migration.

### 5.7. Bổ sung kiểm thử conflict

- Thêm test vào `backend/tests/test_flash_sale.py` cho overlap một phần, slot kề nhau không overlap, hai campaign inactive được trùng lịch, và conflict chỉ được tính khi campaign+slot+item đều active và slot chưa kết thúc.
- Kiểm tra thêm item vào lịch active bị chặn; thêm item vào campaign inactive/slot inactive được phép; kích hoạt campaign/slot/item bị chặn nếu có conflict nội bộ hoặc chéo campaign; bulk activation rollback toàn bộ và lỗi 409 liệt kê campaign/slot/product.
- Kiểm tra API picker theo slot trả thông tin conflict đầy đủ, đánh dấu sản phẩm bị khóa; target campaign/slot inactive vẫn cho thêm tự do.
- Kiểm thử cạnh tranh hai thao tác kích hoạt cùng sản phẩm trên PostgreSQL (SQLite không xác thực được row-level `FOR UPDATE`).
