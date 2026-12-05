from fastapi import APIRouter

from src.app.modules.admin.statistics.router import admin_statistics_router
from src.app.modules.admin.users.router import router as admin_users_router
from src.app.modules.auth.router import router as auth_router
from src.app.modules.banners.router import admin_router as admin_banners_router
from src.app.modules.banners.router import public_router as banners_router
from src.app.modules.carts.router import router as cart_router
from src.app.modules.categories.admin_router import admin_category_router
from src.app.modules.categories.router import router as categories_router
from src.app.modules.chat.router import chat_router
from src.app.modules.delivery.router import router as shipper_orders_router
from src.app.modules.emails.router import router as email_router
from src.app.modules.flash_sales import admin_flash_sale_router, flash_sale_router
from src.app.modules.locations.router import router as locations_router
from src.app.modules.media import media_router
from src.app.modules.orders.routers.admin_order_action_router import (
    router as admin_order_action_router,
)
from src.app.modules.orders.routers.admin_order_bulk_router import (
    router as admin_order_bulk_router,
)
from src.app.modules.orders.routers.admin_order_cancel_router import (
    router as admin_order_cancel_router,
)
from src.app.modules.orders.routers.admin_order_query_router import (
    router as admin_order_query_router,
)
from src.app.modules.orders.routers.checkout_router import router as checkout_router
from src.app.modules.orders.routers.order_router import router as order_router
from src.app.modules.payments.router import router as payments_router
from src.app.modules.posts.router import router as admin_posts_router
from src.app.modules.posts.topic_router import router as admin_topics_router
from src.app.modules.posts.user_posts_router import router as client_posts_router
from src.app.modules.products.admin_router import admin_product_router
from src.app.modules.products.router import router as products_router
from src.app.modules.shipping_addresses.router import (
    router as shipping_addresses_router,
)
from src.app.modules.users.router import router as users_router

# Tạo router tổng cho v1
api_v1_router = APIRouter(prefix="/api/v1")

# Nối các router từ từng module vào
api_v1_router.include_router(media_router)
api_v1_router.include_router(admin_statistics_router)
api_v1_router.include_router(banners_router)
api_v1_router.include_router(admin_banners_router)
api_v1_router.include_router(admin_posts_router)
api_v1_router.include_router(admin_topics_router)
api_v1_router.include_router(client_posts_router)
api_v1_router.include_router(products_router)
api_v1_router.include_router(admin_product_router)
api_v1_router.include_router(categories_router)
api_v1_router.include_router(admin_category_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(locations_router)
api_v1_router.include_router(users_router)
api_v1_router.include_router(admin_users_router)
api_v1_router.include_router(shipping_addresses_router)
api_v1_router.include_router(cart_router)
api_v1_router.include_router(checkout_router)
api_v1_router.include_router(order_router)
for admin_order_routes in (
    admin_order_query_router,
    admin_order_bulk_router,
    admin_order_action_router,
    admin_order_cancel_router,
):
    api_v1_router.include_router(admin_order_routes)
api_v1_router.include_router(shipper_orders_router)
api_v1_router.include_router(payments_router)
api_v1_router.include_router(chat_router)
api_v1_router.include_router(email_router)
api_v1_router.include_router(flash_sale_router)
api_v1_router.include_router(admin_flash_sale_router)
