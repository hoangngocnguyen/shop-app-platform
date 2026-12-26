# TÀI LIỆU HƯỚNG DẪN SỬ DỤNG HỆ THỐNG SHOP4U

| Thông tin | Chi tiết |
| :--- | :--- |
| **Tên hệ thống** | Website thương mại điện tử Shop4U |
| **Địa chỉ chạy local** | `http://localhost:3000` khi frontend đang chạy |
| **Phiên bản tài liệu** | 1.0 |
| **Ngày cập nhật** | 23/12/2026 |
| **Đối tượng sử dụng** | Khách hàng, Quản trị viên, Shipper |

---

## 1. Giới thiệu chung

### 1.1. Mục đích và phạm vi
Tài liệu hướng dẫn chi tiết thao tác sử dụng các chức năng trên website **Shop4U** theo từng vai trò:
- **Khách hàng:** Tìm kiếm, mua sắm, thanh toán, theo dõi đơn hàng và đánh giá sản phẩm.
- **Quản trị viên:** Quản lý sản phẩm, kho, đơn hàng, nội dung hiển thị, người dùng và chương trình Flash Sale.
- **Shipper:** Tiếp nhận đơn, cập nhật trạng thái giao hàng và kiểm tra tiền COD theo đơn.

### 1.2. Quy ước trong tài liệu
| Ký hiệu | Ý nghĩa |
| :--- | :--- |
| **Chữ in đậm** | Tên nút bấm, menu, tab hoặc nhãn hiển thị đúng trên giao diện |
| `(*)` | Trường dữ liệu bắt buộc phải nhập |
| `A → B` | Đường dẫn điều hướng từ mục A sang mục B |
| **Lưu ý** | Thông tin bổ sung giúp thao tác nhanh hoặc tránh nhầm lẫn |
| **Cảnh báo** | Thao tác quan trọng ảnh hưởng trực tiếp đến đơn hàng, thanh toán hoặc dữ liệu |

---

## 2. Yêu cầu hệ thống và Bắt đầu nhanh

### 2.1. Yêu cầu trình duyệt & kết nối
- Máy tính hoặc thiết bị di động có kết nối Internet ổn định.
- Trình duyệt web phiên bản mới (Google Chrome, Microsoft Edge, Safari hoặc Firefox).

### 2.2. Tổng quan giao diện và điều hướng
- **Khách hàng:** Thanh tìm kiếm, Danh mục, Flash Sale, Bài viết, Giỏ hàng, Tài khoản và nút Chat hỗ trợ.
- **Quản trị viên:** Thanh menu quản trị bên trái (`Tổng quan`, `Thống kê`, `Đơn hàng`, `Sản phẩm`, `Danh mục`, `Nhập kho`, `Người dùng`, `Banner`, `Bài viết`, `Flash Sale`).
- **Shipper:** Khu vực `Shipper → Đơn hàng` (đơn chờ nhận, đơn đang giao, thống kê COD).

<!-- Ảnh: ./images/01-gioi-thieu/2.2_1_tong_quan_khach_hang.png — Giao diện trang chủ website và các khu vực điều hướng chính -->

---

## 3. Hướng dẫn dành cho Khách hàng

| Mã mục | Chức năng | Phạm vi thao tác |
| :--- | :--- | :--- |
| **3.1** | Tài khoản | Đăng nhập, cập nhật hồ sơ và ảnh đại diện |
| **3.2** | Khám phá cửa hàng | Xem trang chủ, duyệt danh mục, tìm kiếm/lọc sản phẩm, xem bài viết và Flash Sale |
| **3.3** | Giỏ hàng | Thêm sản phẩm, đổi số lượng, xóa sản phẩm, chọn sản phẩm cần mua |
| **3.4** | Đặt hàng và Thanh toán | Chọn địa chỉ, thanh toán COD/VNPAY, xác nhận đơn và xem kết quả |
| **3.5** | Đơn hàng | Xem lịch sử đơn, lọc theo trạng thái, xem chi tiết đơn, hủy đơn *(nếu đủ điều kiện)* |
| **3.6** | Địa chỉ giao hàng | Thêm mới, chỉnh sửa, xóa và đặt địa chỉ giao hàng mặc định |
| **3.7** | Đánh giá sản phẩm | Xem danh sách sản phẩm đủ điều kiện đánh giá, gửi sao/nhận xét |
| **3.8** | Hỗ trợ mua sắm | Tra cứu FAQ, chính sách vận chuyển/đổi trả và chat với trợ lý mua sắm |


## 4. Hướng dẫn dành cho Quản trị viên

| Mã mục | Chức năng | Đường dẫn |
| :--- | :--- | :--- |
| **4.1** | Tổng quan và thống kê | `Quản trị → Tổng quan`; `Thống kê` |
| **4.2** | Quản lý đơn hàng | `Quản trị → Đơn hàng` |
| **4.3** | Quản lý sản phẩm và danh mục | `Quản trị → Sản phẩm`; `Danh mục` |
| **4.4** | Quản lý nhập kho | `Quản trị → Nhập kho` |
| **4.5** | Quản lý người dùng | `Quản trị → Người dùng` |
| **4.6** | Quản lý nội dung hiển thị | `Quản trị → Banner`; `Bài viết` |
| **4.7** | Quản lý Flash Sale | `Quản trị → Flash Sale` |

Mỗi mục hướng dẫn mô tả điều kiện sử dụng, đường dẫn truy cập, các thao tác, kết quả và cách xử lý tình huống thường gặp.

---

## 5. Hướng dẫn dành cho Shipper

| Mã mục | Chức năng | Đường dẫn |
| :--- | :--- | :--- |
| **5.1** | Tiếp nhận và xử lý giao hàng | `Shipper → Đơn hàng` |
| **5.2** | Theo dõi giao hàng và tiền COD | `Shipper → Đơn hàng` |

Hướng dẫn shipper bao gồm nhận đơn, cập nhật kết quả giao và kiểm tra tiền COD theo đơn.

---

## 6. Câu hỏi thường gặp (FAQ) và Hỗ trợ kỹ thuật
- Xem cách xử lý lỗi đăng nhập, đơn hàng, dữ liệu quản trị và giao hàng tại mục FAQ cuối tài liệu.
- Dùng **Chat** trên website hoặc liên hệ kênh hỗ trợ chính thức do đơn vị vận hành cung cấp. Không gửi mật khẩu hoặc mã xác minh khi báo lỗi.
- Lịch sử phiên bản được ghi ở cuối mục FAQ.
