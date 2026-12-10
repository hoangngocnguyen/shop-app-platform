import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status
from starlette.concurrency import run_in_threadpool

from src.app.core.config import settings
from src.app.core.exceptions import AppException


class MediaService:
    @staticmethod
    async def upload_image(
        file: UploadFile,
        folder: str,
    ) -> dict:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File tải lên phải là hình ảnh",
            )

        cloudinary_credentials = (
            settings.CLOUDINARY_CLOUD_NAME,
            settings.CLOUDINARY_API_KEY,
            settings.CLOUDINARY_API_SECRET,
        )
        if not all(value.strip() for value in cloudinary_credentials):
            raise AppException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                message=(
                    "Dịch vụ lưu trữ ảnh chưa được cấu hình đầy đủ. "
                    "Vui lòng liên hệ quản trị viên."
                ),
                error_code="MEDIA_STORAGE_NOT_CONFIGURED",
            )

        try:
            file_bytes = await file.read()

            response = await run_in_threadpool(
                cloudinary.uploader.upload,
                file_bytes,
                folder=folder,
                resource_type="image",
                quality="auto",
                fetch_format="auto",
            )

            return {
                "public_id": response.get("public_id"),
                "url": response.get("secure_url"),
                "format": response.get("format"),
            }
        finally:
            await file.seek(0)

    @staticmethod
    async def delete_image(public_id: str) -> dict:
        response = await run_in_threadpool(
            cloudinary.uploader.destroy,
            public_id,
            resource_type="image",
        )

        if response.get("result") != "ok":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Không thể xóa file: {public_id}",
            )

        return {
            "message": "Xóa thành công",
            "public_id": public_id,
        }
