"""Regression checks for shared branding, payment labels and email-safe markup."""

from datetime import datetime
from decimal import Decimal
from email import message_from_string
from email.header import decode_header, make_header
from html.parser import HTMLParser
from unittest.mock import MagicMock

import pytest
from fastapi import BackgroundTasks

from src.app.core.config import settings
from src.app.modules.emails.router import test_send_email as send_test_email
from src.app.modules.emails.schema import TestEmailRequest as EmailTestRequest
from src.app.modules.emails.service import GmailSmtpEmailSender, format_money
from src.app.modules.orders.enums.order_enums import PaymentMethod


TEMPLATES = (
    "order_placed.html", "order_shipping.html", "order_delivered.html",
    "order_cancelled.html", "account_status.html", "password_changed.html",
    "reset_password.html", "test_email.html",
)


@pytest.fixture
def email_context():
    return {
        "customer_name": "Nguyễn Văn An",
        "order_code": "OD2612272009017IU152",
        "payment_method": "BANK_TRANSFER",
        "payment_url": "https://example.com/payment?orderId=123&source=email",
        "total_amount": "36,490,000",
        "items": [{
            "product_name": "Điện thoại phiên bản đặc biệt " * 5,
            "variant_info": "Xanh / 512 GB",
            "quantity": 2,
            "unit_price": Decimal("18245000"),
            "subtotal": Decimal("36490000"),
        }],
        "tracking_code": "TRACKING" * 12,
        "shipping_address": "123 Nguyễn Văn Linh, phường Tân Phong, Thành phố Hồ Chí Minh",
        "delivered_at": "27/12/2026 20:09",
        "cancel_reason": "Khách hàng yêu cầu hủy đơn",
        "is_locked": True,
        "reason": "Tài khoản cần được xác minh",
        "changed_at": "27/12/2026 20:09",
        "account_email": "long.account.address.for.email.layout@example.com",
        "reset_link": "https://example.com/reset?token=" + "a" * 256 + "&source=email",
        "content": "Nội dung thư thử nghiệm",
    }


@pytest.mark.parametrize("template", TEMPLATES)
def test_shared_brand_and_autoescaping(template, email_context, monkeypatch):
    monkeypatch.setattr(settings, "SMTP_FROM_NAME", "  Cửa hàng thử nghiệm  ")
    email_context["brand_name"] = "Unwanted override"
    email_context["customer_name"] = "<img src=x onerror=alert(1)>"
    html = GmailSmtpEmailSender()._render_template(template, email_context)
    assert "Cửa hàng thử nghiệm" in html
    assert "Shop App Platform" not in html
    assert "Unwanted override" not in html
    assert "<img" not in html
    assert f"© {datetime.now().year}" in html
    assert "display:flex" not in html.replace(" ", "")
    if template != "test_email.html":
        assert "&lt;img" in html


@pytest.mark.parametrize(("method", "expected"), [
    ("BANK_TRANSFER", "Chuyển khoản ngân hàng (VietQR)"),
    ("COD", "Thanh toán khi nhận hàng (COD)"),
    ("VNPAY", "VNPAY"),
    (PaymentMethod.BANK_TRANSFER, "Chuyển khoản ngân hàng (VietQR)"),
    (None, "Chưa xác định"),
    ("UNRECOGNIZED", "Chưa xác định"),
])
def test_payment_labels_and_cta(method, expected, email_context):
    email_context["payment_method"] = method
    html = GmailSmtpEmailSender()._render_template("order_placed.html", email_context)
    assert expected in html
    assert "BANK_TRANSFER" not in html
    assert ("Thanh toán VNPAY ngay" in html) == (method == "VNPAY")


def test_no_payment_button_without_url(email_context):
    email_context.update(payment_method="VNPAY", payment_url=None)
    html = GmailSmtpEmailSender()._render_template("order_placed.html", email_context)
    assert "Thanh toán VNPAY ngay" not in html


class ProductTableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_products = False
        self.rows = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "table" and attrs.get("class") == "table-items":
            self.in_products = True
        if self.in_products:
            if tag == "tr":
                self.rows.append(0)
            if tag in ("th", "td"):
                self.rows[-1] += 1

    def handle_endtag(self, tag):
        if tag == "table":
            self.in_products = False


@pytest.mark.parametrize("template", TEMPLATES[:4])
def test_product_table_has_two_columns_and_preserves_data(template, email_context):
    email_context["items"].append({
        "product_name": "<script>alert(1)</script>", "variant_info": None,
        "quantity": 1, "unit_price": "100,000", "subtotal": "100,000",
    })
    html = GmailSmtpEmailSender()._render_template(template, email_context)
    parser = ProductTableParser()
    parser.feed(html)
    assert parser.rows == [2, 2, 2]
    assert "2 × 18,245,000 đ" in html
    assert "36,490,000 đ" in html
    assert "1 × 100,000 đ" in html
    assert "Xanh / 512 GB" in html
    assert "<script>" not in html
    assert "&lt;script&gt;" in html
    assert "None" not in html


def test_optional_fields_and_unlocked_account(email_context):
    sender = GmailSmtpEmailSender()
    email_context.update(tracking_code=None, items=[], reason=None, is_locked=False)
    shipping = sender._render_template("order_shipping.html", email_context)
    assert "Mã vận đơn:" not in shipping
    assert 'class="table-items"' not in shipping
    assert "Tổng giá trị đơn hàng:" in shipping
    account = sender._render_template("account_status.html", email_context)
    assert "KÍCH HOẠT LẠI" in account
    assert "Lý do:" not in account
    email_context["is_locked"] = True
    account = sender._render_template("account_status.html", email_context)
    assert "TẠM KHÓA" in account
    assert "Lý do:" not in account


@pytest.mark.parametrize("value", [Decimal("36490000"), 36490000, "36,490,000"])
def test_money_format_accepts_existing_inputs(value):
    assert format_money(value) == "36,490,000"


@pytest.mark.parametrize("brand", ["", "   "])
def test_blank_brand_uses_single_config_default(brand, monkeypatch):
    monkeypatch.setattr(settings, "SMTP_FROM_NAME", brand)
    assert settings.email_brand_name == "Shop4U"
    assert EmailTestRequest(to_email="test@example.com").subject.startswith("[Shop4U]")


def test_test_email_renders_plain_text_and_custom_subject(monkeypatch):
    monkeypatch.setattr(settings, "SMTP_FROM_NAME", "Demo Brand")
    request = EmailTestRequest(to_email="test@example.com", content="Hello <script>bad()</script>")
    assert request.subject.startswith("[Demo Brand]")
    request.subject = "Custom subject"
    sender = GmailSmtpEmailSender()
    smtp = MagicMock(return_value=True)
    monkeypatch.setattr(sender, "_send_smtp_raw", smtp)
    background = BackgroundTasks()
    send_test_email(request, background, sender)
    task = background.tasks[0]
    assert task.kwargs["subject"] == "Custom subject"
    html = task.kwargs["html_content"]
    assert "<title>Custom subject</title>" in html
    assert "Hello &lt;script&gt;bad()&lt;/script&gt;" in html
    assert "<script>" not in html


def test_sender_subject_and_body_share_brand(monkeypatch):
    monkeypatch.setattr(settings, "SMTP_FROM_NAME", "  Demo Brand  ")
    monkeypatch.setattr(settings, "SMTP_USER", "test@example.com")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "test")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    smtp = MagicMock()
    monkeypatch.setattr("smtplib.SMTP", lambda *args, **kwargs: smtp)
    sender = GmailSmtpEmailSender()
    assert sender.send_reset_password("receiver@example.com", "Customer", "https://example.com/reset")
    raw = smtp.__enter__.return_value.sendmail.call_args.args[2]
    message = message_from_string(raw)
    assert "Demo Brand" in str(make_header(decode_header(message["From"])))
    assert str(make_header(decode_header(message["Subject"]))).startswith("[Demo Brand]")
    html = message.get_payload()[0].get_payload(decode=True).decode("utf-8")
    assert "Demo Brand" in html
