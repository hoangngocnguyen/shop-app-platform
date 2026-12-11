from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from src.app.core.database import get_db
from src.app.core.deps import require_any_role
from src.app.core.response import ApiResponse, success_response
from src.app.modules.reviews.schema import ReviewResponse, UpdateReviewStatusRequest
from src.app.modules.reviews.service import ReviewService
from src.app.modules.users.model import User

admin_review_router = APIRouter(tags=["Review Administration"])
admin_or_staff = require_any_role(["ADMIN", "STAFF"])


@admin_review_router.patch(
    "/reviews/{review_id}/status",
    response_model=ApiResponse[ReviewResponse],
    status_code=status.HTTP_200_OK,
    summary="Ẩn / Hiện đánh giá (Admin / Staff)",
)
def update_review_status(
    payload: UpdateReviewStatusRequest,
    review_id: int = Path(..., gt=0, description="ID đánh giá"),
    db: Session = Depends(get_db),
    _: User = Depends(admin_or_staff),
) -> ApiResponse[ReviewResponse]:
    updated = ReviewService.update_review_status(db=db, review_id=review_id, payload=payload)
    return success_response(
        data=ReviewResponse.model_validate(updated),
        message="Cập nhật trạng thái đánh giá thành công",
    )
