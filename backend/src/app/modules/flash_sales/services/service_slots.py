from src.app.core.exceptions import AppException, BadRequestException, NotFoundException
from src.app.core.redis import FlashSaleRedisService
from src.app.modules.flash_sales.model import FlashSaleSlot
from src.app.modules.flash_sales.schema import (
    FlashSaleSlotCreate,
    FlashSaleSlotResponse,
    FlashSaleSlotUpdate,
)
from src.app.modules.flash_sales.services.service_base import FlashSaleServiceBase


class FlashSaleSlotOperationsMixin(FlashSaleServiceBase):
    def create_slot(
        self, campaign_id: int, payload: FlashSaleSlotCreate
    ) -> FlashSaleSlotResponse:
        # 1. Tao khung gio trong pham vi thoi gian chien dich.
        campaign = self.repo.get_campaign_by_id(campaign_id)
        if not campaign:
            raise NotFoundException("Chiến dịch Flash Sale", campaign_id)

        s_at = self._to_utc(payload.start_at)
        e_at = self._to_utc(payload.end_at)
        c_start = self._to_utc(campaign.start_at)
        c_end = self._to_utc(campaign.end_at)
        if s_at < c_start or e_at > c_end:
            raise BadRequestException(
                "Thời gian khung giờ phải nằm trong khoảng thời gian của chiến dịch"
            )
        if self.repo.has_overlapping_slot(campaign_id, s_at, e_at):
            raise AppException(
                status_code=409,
                message="Khung giờ bị chồng lấn với một khung giờ khác trong chiến dịch",
                error_code="SLOT_TIME_OVERLAP",
            )

        slot = FlashSaleSlot(
            campaign_id=campaign_id,
            title=payload.title,
            start_at=s_at,
            end_at=e_at,
            is_active=payload.is_active,
        )
        self.db.add(slot)
        self.db.commit()
        self.db.refresh(slot)
        return self._build_slot_response(slot, include_items=False)

    def update_slot(
        self, slot_id: int, payload: FlashSaleSlotUpdate
    ) -> FlashSaleSlotResponse:
        # 1. Cap nhat khung gio va dong bo lai Redis khi can.
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)

        data = payload.model_dump(exclude_unset=True)
        edits_slot = bool(set(data) - {"is_active"})
        if slot.is_active and edits_slot:
            raise BadRequestException("Hãy tạm ngưng khung giờ trước khi chỉnh sửa")
        refresh_runtime = any(
            key in data for key in ("is_active", "start_at", "end_at")
        )
        s_at = self._to_utc(data.get("start_at", slot.start_at))
        e_at = self._to_utc(data.get("end_at", slot.end_at))
        schedule_changed = s_at != self._to_utc(slot.start_at) or e_at != self._to_utc(
            slot.end_at
        )
        if schedule_changed and self.repo.slot_has_orders(slot_id):
            raise AppException(
                status_code=409,
                message="Không thể thay đổi thời gian khung giờ đã phát sinh đơn hàng",
                error_code="SLOT_HAS_ORDERS",
            )
        if e_at <= s_at:
            raise BadRequestException(
                "Thời gian kết thúc phải lớn hơn thời gian bắt đầu"
            )

        c_start = self._to_utc(slot.campaign.start_at)
        c_end = self._to_utc(slot.campaign.end_at)
        if s_at < c_start or e_at > c_end:
            raise BadRequestException(
                "Thời gian khung giờ phải nằm trong khoảng thời gian của chiến dịch"
            )
        if self.repo.has_overlapping_slot(
            slot.campaign_id, s_at, e_at, exclude_slot_id=slot_id
        ):
            raise AppException(
                status_code=409,
                message="Khung giờ bị chồng lấn với một khung giờ khác trong chiến dịch",
                error_code="SLOT_TIME_OVERLAP",
            )

        if data.get("is_active") is True and not slot.is_active:
            self._validate_slot_activation(slot, s_at, e_at)

        for key, val in data.items():
            if key in {"start_at", "end_at"} and val is not None:
                val = self._to_utc(val)
            setattr(slot, key, val)

        self.db.commit()
        self.db.refresh(slot)
        if refresh_runtime:
            for item in slot.items:
                if slot.is_active and slot.campaign.is_active and item.is_active:
                    self._warmup_item_redis(item, slot.end_at)
                else:
                    FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        return self._build_slot_response(slot, include_inactive=True)

    def delete_slot(self, slot_id: int) -> None:
        # 1. Xoa khung gio sau khi kiem tra giao dich da phat sinh.
        slot = self.repo.get_slot_by_id(slot_id)
        if not slot:
            raise NotFoundException("Khung giờ Flash Sale", slot_id)
        for item in slot.items:
            if item.flash_sold > 0:
                raise AppException(
                    status_code=409,
                    message="Không thể xóa khung giờ đã có sản phẩm được bán",
                    error_code="SLOT_HAS_ORDERS",
                )
        for item in slot.items:
            FlashSaleRedisService.delete_item_keys(item.flash_sale_item_id)
        self.db.delete(slot)
        self.db.commit()
