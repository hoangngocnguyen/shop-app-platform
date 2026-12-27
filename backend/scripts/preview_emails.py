"""Render synthetic email previews without sending mail.

Run from backend: .venv/Scripts/python.exe -m scripts.preview_emails
Output: ../test-results/email-previews (ignored by Git).
"""

import re
from decimal import Decimal
from pathlib import Path

from src.app.modules.emails.service import GmailSmtpEmailSender


def main() -> None:
    output = Path(__file__).resolve().parents[2] / "test-results" / "email-previews"
    output.mkdir(parents=True, exist_ok=True)
    sender = GmailSmtpEmailSender()
    context = {
        "customer_name": "Nguyễn Minh Anh",
        "order_code": "OD2612272009017IU152",
        "payment_method": "BANK_TRANSFER",
        "payment_url": None,
        "total_amount": "36,490,000",
        "items": [{
            "product_name": "Điện thoại Samsung Galaxy phiên bản đặc biệt, màn hình lớn",
            "variant_info": "Xanh ngọc / 512 GB / Bảo hành chính hãng",
            "quantity": 2,
            "unit_price": Decimal("18245000"),
            "subtotal": Decimal("36490000"),
        }],
        "tracking_code": "VNPOST123456789012345678901234567890",
        "shipping_address": "Căn hộ 1208, tòa nhà A, 123 Nguyễn Văn Linh, phường Tân Phong, Thành phố Hồ Chí Minh",
        "delivered_at": "27/12/2026 20:09",
        "cancel_reason": "Khách hàng muốn thay đổi địa chỉ giao hàng và lựa chọn sản phẩm khác phù hợp hơn.",
        "is_locked": True,
        "reason": "Tài khoản cần được xác minh. Vui lòng liên hệ bộ phận chăm sóc khách hàng để được hướng dẫn.",
        "changed_at": "27/12/2026 20:09",
        "account_email": "nguyen.minh.anh.tai.khoan.mua.sam@example.com",
        "reset_link": "https://example.com/reset-password?token=" + "a" * 256 + "&source=email",
        "content": "Đây là thư kiểm tra giao diện.\nNội dung <HTML> được hiển thị dưới dạng văn bản.",
    }
    templates = [
        "order_placed", "order_shipping", "order_delivered", "order_cancelled",
        "account_status", "password_changed", "reset_password", "test_email",
    ]
    scenarios = [(name, name, {}) for name in templates]
    scenarios.extend([
        ("order_placed_vnpay", "order_placed", {
            "payment_method": "VNPAY", "payment_url": "https://example.com/payment?orderId=123",
        }),
        ("order_placed_cod", "order_placed", {"payment_method": "COD"}),
        ("account_unlocked", "account_status", {"is_locked": False}),
        ("order_placed_stress", "order_placed", {
            "order_code": "OD" + "1234567890" * 8,
            "total_amount": "999,999,999,999",
            "items": [{
                "product_name": "Sản phẩm tên dài " * 8 + "LONGCODE" * 12,
                "variant_info": "Thông tin biến thể " * 6,
                "quantity": 99, "unit_price": "10,101,010,101", "subtotal": "999,999,999,999",
            }] * 6,
        }),
    ])
    for name, template, overrides in scenarios:
        html = sender._render_template(template + ".html", {**context, **overrides})
        (output / f"{name}.html").write_text(html, encoding="utf-8")
        stripped = re.sub(r"<style>.*?</style>", "", html, flags=re.DOTALL)
        (output / f"{name}_inline_only.html").write_text(stripped, encoding="utf-8")
    print(f"Rendered {len(scenarios) * 2} previews to {output}")


if __name__ == "__main__":
    main()
