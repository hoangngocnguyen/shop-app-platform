import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.app.api.v1.router import api_v1_router
from src.app.core.config import settings
from src.app.core.exceptions import register_exception_handlers
from src.app.core.redis import reset_redis_client
from src.app.modules.chat.llm_client import close_shared_http_client
from src.app.modules.flash_sales.scheduler import flash_sale_expiry_loop
from src.app.modules.media.config import setup_cloudinary


@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- STARTUP LOGIC ---
    # Chạy tất cả các cấu hình 3rd-party dịch vụ ở đây
    setup_cloudinary()
    print("🚀 Cloudinary initialized successfully!")
    expiry_task = None
    if os.getenv("DISABLE_SCHEDULER") != "1":
        expiry_task = asyncio.create_task(flash_sale_expiry_loop(interval_seconds=60))

    yield  # Ứng dụng bắt đầu nhận request từ Client tại đây

    # --- SHUTDOWN LOGIC ---
    # Dọn dẹp tài nguyên (kết nối DB, HTTP pool, Redis, background tasks...) khi app tắt
    if expiry_task is not None:
        expiry_task.cancel()
        try:
            await expiry_task
        except asyncio.CancelledError:
            pass
    reset_redis_client()
    await close_shared_http_client()
    print("🛑 Application shutdown")


app = FastAPI(
    title="Shop App API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)

app.include_router(api_v1_router)

# [REFACTOR: Đăng ký tập trung toàn bộ Exception Handlers thay vì add thủ công từng handler]
register_exception_handlers(app)


@app.get("/")
def root():
    return {"message": "Shop App API"}


@app.get("/health")
def health_check():
    return {"status": "ok"}
