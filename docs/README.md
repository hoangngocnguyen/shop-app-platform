# Tài liệu Shop App Platform

> Trung tâm điều hướng tới hướng dẫn thiết lập, quy chuẩn kỹ thuật và tài liệu nghiệp vụ của dự án.

## Bắt đầu

- [README dự án](../README.md) — giới thiệu, công nghệ và chạy nhanh local.
- [Hướng dẫn setup đầy đủ](development/setup.md) — môi trường, biến cấu hình, migration, seed và xử lý lỗi.
- [Đóng góp](../CONTRIBUTING.md) · [Quy tắc ứng xử](../CODE_OF_CONDUCT.md) · [Chính sách bảo mật](../SECURITY.md)

## Tài liệu theo thành phần

### Backend

- [Hướng dẫn lệnh và quy trình backend](backend/instruction.md)
- [Quy chuẩn phát triển](backend/standards.md)
- [Thiết kế cơ sở dữ liệu](backend/database.md)
- [Logging và theo dõi request](backend/logging.md)
- [README backend](../backend/README.md)

### Frontend

- [Hướng dẫn lệnh frontend](frontend/instruction.md)
- [Quy chuẩn phát triển](frontend/standards.md)
- [Kế hoạch giao diện thanh toán](frontend/order-payment/plan.md)
- [Lịch sử đơn hàng](frontend/order-payment/order-history.md)
- [README frontend](../frontend/README.md)

### Nghiệp vụ và kế hoạch module

- **Đơn hàng:** [checkout](modules/order/checkout.md), [vòng đời đơn](modules/order/order.md), [thanh toán](modules/order/payment.md), [cập nhật đơn](modules/order/update-order.md), [cập nhật giỏ sau đặt hàng](modules/order/05-update-cart-after-order.md).
- **Flash sale:** [phân tích](modules/flashsale/analyse.md), [kế hoạch sửa](modules/flashsale/01-fix-flashsale.md).
- **Email:** [gửi email](modules/send-email/plan.md), [quên mật khẩu](modules/send-email-reset-password/plan.md), [phương án bổ sung](modules/send-email-reset-password/plan2.md).

Các tài liệu có tên `plan` hoặc `analyse` là thiết kế/kế hoạch; hãy kiểm tra implementation hiện tại trước khi coi chúng là mô tả hành vi đã phát hành.
