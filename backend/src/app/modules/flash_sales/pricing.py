from dataclasses import dataclass
from decimal import Decimal
from enum import Enum

from src.app.modules.flash_sales.model import FlashSaleItem
from src.app.modules.products.model import Product


class FlashSaleFallbackReason(str, Enum):
    """Lý do tiếng Việt hiển thị khi không áp dụng được giá Flash Sale."""

    USER_LIMIT_REACHED = "Bạn đã sử dụng hết lượt mua Flash Sale cho sản phẩm này."
    EXCEEDS_USER_LIMIT = "Số lượng vượt quá giới hạn mua Flash Sale của bạn."
    EXCEEDS_QUOTA = "Flash Sale không còn đủ suất cho số lượng này."
    OUT_OF_STOCK = "Sản phẩm hiện đã hết hàng."
    INACTIVE_SLOT = "Flash Sale hiện không hoạt động."


def _calculate_discount_percent(
    reference_price: Decimal, effective_price: Decimal
) -> int:
    """Tính phần trăm giảm giá so với giá niêm yết."""
    if reference_price <= 0:
        return 0
    return max(0, round((reference_price - effective_price) / reference_price * 100))


@dataclass(frozen=True)
class EffectivePrice:
    effective_price: Decimal
    original_price: Decimal
    discount_percent: int
    is_flash_sale_applied: bool
    fallback_reason: FlashSaleFallbackReason | None = None


def resolve_effective_price(
    product: Product,
    item: FlashSaleItem | None = None,
    user_purchased_count: int = 0,
    requested_qty: int = 1,
) -> EffectivePrice:
    """Tính giá hiệu lực thống nhất cho một dòng sản phẩm."""
    original = product.price
    regular = product.sale_price if product.sale_price is not None else product.price
    reason: FlashSaleFallbackReason | None = None
    if product.quantity <= 0:
        reason = FlashSaleFallbackReason.OUT_OF_STOCK
    elif item is None:
        reason = None
    else:
        remaining = max(0, item.flash_quantity - item.flash_sold)
        if remaining <= 0:
            reason = FlashSaleFallbackReason.EXCEEDS_QUOTA
        elif user_purchased_count >= item.limit_per_user:
            reason = FlashSaleFallbackReason.USER_LIMIT_REACHED
        elif requested_qty > item.limit_per_user - user_purchased_count:
            reason = FlashSaleFallbackReason.EXCEEDS_USER_LIMIT
        elif requested_qty > remaining:
            reason = FlashSaleFallbackReason.EXCEEDS_QUOTA
        else:
            flash = item.flash_price
            pct = _calculate_discount_percent(original, flash)
            return EffectivePrice(flash, original, pct, True)

    return EffectivePrice(
        regular,
        original,
        _calculate_discount_percent(original, regular),
        False,
        reason,
    )
