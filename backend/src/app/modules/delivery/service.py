from uuid import UUID

from fastapi import UploadFile
from sqlalchemy.orm import Session

from src.app.modules.delivery.action_service import DeliveryActionService
from src.app.modules.delivery.helpers import get_shipper_areas, to_shipper_order_out
from src.app.modules.delivery.query_service import DeliveryQueryService
from src.app.modules.delivery.schemas import (
    DeliveryFailReason,
    ShipperAreaOut,
    ShipperOrderOut,
    ShipperStatsOut,
)
from src.app.modules.media.service import MediaService

__all__ = ["DeliveryService", "MediaService", "to_shipper_order_out"]


class DeliveryService:
    """Facade điều phối nghiệp vụ giao hàng cho Shipper theo tiêu chuẩn SPX / LEX."""

    @staticmethod
    def get_stats(db: Session, shipper_id: UUID) -> ShipperStatsOut:
        return DeliveryQueryService.get_stats(db, shipper_id)

    @staticmethod
    def get_my_areas(db: Session, shipper_id: UUID) -> list[ShipperAreaOut]:
        return get_shipper_areas(db, shipper_id)

    @staticmethod
    def get_available_orders(
        db: Session,
        q: str | None,
        page: int,
        limit: int,
        shipper_id: UUID | None = None,
        enforce_area: bool = True,
    ) -> tuple[list[ShipperOrderOut], int, bool]:
        return DeliveryQueryService.get_available_orders(
            db,
            q,
            page,
            limit,
            shipper_id=shipper_id,
            enforce_area=enforce_area,
        )

    @staticmethod
    def pickup_order(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        enforce_area: bool = True,
    ) -> ShipperOrderOut:
        return DeliveryActionService.pickup_order(
            db, order_id, shipper_id, enforce_area=enforce_area
        )

    @staticmethod
    def get_my_orders(
        db: Session,
        shipper_id: UUID,
        status_filter: str | None,
        page: int,
        limit: int,
        q: str | None = None,
    ) -> tuple[list[ShipperOrderOut], int]:
        return DeliveryQueryService.get_my_orders(
            db, shipper_id, status_filter, page, limit, q=q
        )

    @staticmethod
    async def confirm_delivery(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        proof_image: UploadFile,
        note: str | None = None,
    ) -> ShipperOrderOut:
        return await DeliveryActionService.confirm_delivery(
            db=db,
            order_id=order_id,
            shipper_id=shipper_id,
            proof_image=proof_image,
            upload_fn=MediaService.upload_image,
            note=note,
        )

    @staticmethod
    async def report_delivery_failure(
        db: Session,
        order_id: str,
        shipper_id: UUID,
        reason_code: DeliveryFailReason,
        note: str | None = None,
        proof_image: UploadFile | None = None,
    ) -> ShipperOrderOut:
        return await DeliveryActionService.report_delivery_failure(
            db=db,
            order_id=order_id,
            shipper_id=shipper_id,
            reason_code=reason_code,
            upload_fn=MediaService.upload_image,
            note=note,
            proof_image=proof_image,
        )
