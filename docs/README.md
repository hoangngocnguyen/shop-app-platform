# Tài liệu Shop App Platform

> Trung tâm điều hướng tới hướng dẫn thiết lập, quy chuẩn kỹ thuật và tài liệu nghiệp vụ của dự án.

## Bắt đầu

- [README dự án](../README.md) - giới thiệu, công nghệ và chạy nhanh local.
- [Hướng dẫn setup đầy đủ](development/setup.md) - môi trường, biến cấu hình, migration, seed và xử lý lỗi.
- [Đóng góp](../CONTRIBUTING.md) · [Quy tắc ứng xử](../CODE_OF_CONDUCT.md) · [Chính sách bảo mật](../SECURITY.md)

## Kiến trúc và tích hợp

- [Kiến trúc hệ thống](architecture.md) và [thiết kế cơ sở dữ liệu](backend/database.md).
- [Hướng dẫn tích hợp API](api-integration.md) - từ giỏ hàng đến thanh toán và giao hàng.
- [Swagger UI](http://localhost:8000/docs) và [OpenAPI JSON](http://localhost:8000/openapi.json) khi backend local đang chạy.
- [Hướng dẫn sử dụng Shop4U](user-guide/README.md) cho khách hàng, quản trị viên và shipper.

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
- [Kế hoạch trang lịch sử đơn hàng](frontend/order-payment/order-history.md)
- [README frontend](../frontend/README.md)

### Tài liệu nghiệp vụ

- [Checkout và mua lại](modules/order/checkout.md)
- [Vòng đời đơn hàng](modules/order/order.md)
- [Thanh toán đơn hàng](modules/order/payment.md)
