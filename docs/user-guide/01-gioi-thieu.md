# TÀI LIỆU HƯỚNG DẪN SỬ DỤNG HỆ THỐNG SHOP4U

| Thông tin | Chi tiết |
| :--- | :--- |
| **Tên hệ thống** | Website thương mại điện tử Shop4U |
| **Địa chỉ truy cập** | `[Điền URL website Shop4U]` |
| **Phiên bản tài liệu** | 1.0 |
| **Ngày cập nhật** | 23/12/2026 |
| **Đối tượng sử dụng** | Khách hàng, Quản trị viên, Shipper |

---

# 1. Giới thiệu chung

## 1.1. Mục đích và phạm vi tài liệu
Tài liệu này cung cấp hướng dẫn chi tiết từng bước để sử dụng các chức năng trên website thương mại điện tử **Shop4U**, được phân chia theo 03 nhóm vai trò chính:
- **Khách hàng:** Tìm kiếm, xem sản phẩm, tham gia Flash Sale, quản lý giỏ hàng, đặt hàng, thanh toán, theo dõi đơn hàng và gửi đánh giá.
- **Quản trị viên (Admin):** Theo dõi thống kê kinh doanh, quản lý đơn hàng, sản phẩm, danh mục, phiếu nhập kho, tài khoản người dùng, nội dung hiển thị và chiến dịch Flash Sale.
- **Shipper:** Tiếp nhận đơn giao hàng, cập nhật trạng thái giao và theo dõi đối soát thu hộ (COD).

## 1.2. Quy ước trình bày trong tài liệu
Để giúp người đọc thao tác chính xác, tài liệu sử dụng các quy ước sau:

| Ký hiệu / Định dạng | Ý nghĩa |
| :--- | :--- |
| **Chữ in đậm** | Tên nút bấm, menu, tab hoặc nhãn hiển thị đúng trên giao diện website |
| `(*)` | Trường thông tin bắt buộc phải nhập hoặc chọn |
| `A → B` | Đường dẫn điều hướng lần lượt từ mục A sang mục B |
| > **Lưu ý:** | Mẹo hoặc thông tin bổ sung giúp thao tác nhanh hơn |
| > **Cảnh báo:** | Thông tin quan trọng ảnh hưởng trực tiếp đến đơn hàng, thanh toán hoặc dữ liệu |

---

# 2. Yêu cầu hệ thống và Bắt đầu nhanh

## 2.1. Yêu cầu trình duyệt và kết nối
Để website hoạt động ổn định, thiết bị của người dùng cần đáp ứng:
- **Thiết bị:** Máy tính, máy tính bảng hoặc điện thoại thông minh có kết nối Internet ổn định.
- **Trình duyệt web:** Google Chrome, Microsoft Edge, Safari hoặc Firefox phiên bản mới nhất.
- **Tài khoản:** Khách hàng có thể xem sản phẩm mà không cần đăng nhập, nhưng cần **Đăng nhập** để đặt hàng, thanh toán và theo dõi đơn. Quản trị viên và Shipper sử dụng tài khoản đã được cấp quyền tương ứng.

## 2.2. Tổng quan giao diện và điều hướng
Sau khi truy cập website Shop4U, mỗi vai trò sẽ thao tác trên khu vực điều hướng riêng:

- **Khu vực Khách hàng:**
  - **Thanh điều hướng trên cùng (Header):** Logo về Trang chủ, Thanh tìm kiếm sản phẩm, Danh mục, Flash Sale, Bài viết, biểu tượng **Giỏ hàng** và **Tài khoản**.
  - **Góc dưới màn hình:** Nút **Chat** mở trợ lý hỗ trợ mua sắm.
  - **Chân trang (Footer):** Liên kết nhanh tới FAQ, Chính sách vận chuyển và Chính sách đổi trả.
- **Khu vực Quản trị viên (`Quản trị`):**
  - **Thanh menu bên trái (Sidebar):** Gồm các mục `Tổng quan`, `Thống kê`, `Đơn hàng`, `Sản phẩm`, `Danh mục`, `Nhập kho`, `Người dùng`, `Banner`, `Bài viết`, `Flash Sale`.
- **Khu vực Shipper (`Shipper`):**
  - Màn hình quản lý tại `Shipper → Đơn hàng`, gồm danh sách đơn chờ nhận, đơn đang giao và thông tin thống kê COD.

<!-- Ảnh cần thêm: ./images/01-gioi-thieu/2.2_1_tong_quan_khach_hang.png — Giao diện Trang chủ đánh số: (1) Thanh tìm kiếm, (2) Menu chính, (3) Giỏ hàng, (4) Tài khoản, (5) Chat hỗ trợ -->
<!-- Ảnh cần thêm: ./images/01-gioi-thieu/2.2_2_tong_quan_quan_tri.png — Giao diện trang Quản trị đánh số thanh menu bên trái -->
