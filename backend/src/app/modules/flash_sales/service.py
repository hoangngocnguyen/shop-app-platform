"""Diem tuong thich cho cac noi dang dung dich vu Flash Sale."""

from src.app.modules.flash_sales.services.service_campaigns import (
    FlashSaleCampaignOperationsMixin,
)
from src.app.modules.flash_sales.services.service_items import (
    FlashSaleItemOperationsMixin,
)
from src.app.modules.flash_sales.services.service_public import (
    FlashSalePublicQueriesMixin,
)
from src.app.modules.flash_sales.services.service_slots import (
    FlashSaleSlotOperationsMixin,
)


class FlashSaleService(
    FlashSalePublicQueriesMixin,
    FlashSaleCampaignOperationsMixin,
    FlashSaleSlotOperationsMixin,
    FlashSaleItemOperationsMixin,
):
    """Giu nguyen giao dien cua dich vu trong khi chia nho phan cai dat."""
