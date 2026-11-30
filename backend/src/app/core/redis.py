import logging
from datetime import UTC, datetime

import redis
from redis.exceptions import RedisError

from src.app.core.config import settings

logger = logging.getLogger(__name__)

_redis_client: redis.Redis | None = None

# Lua script: atomic check stock + limit_per_user, then decrement stock and increment user count.
# Returns:
#   1  -> reserved successfully
#  -1  -> insufficient stock or key not warmed up
#  -2  -> user limit exceeded
#  -3  -> key not initialized (fallback to DB)
RESERVE_FLASH_SALE_LUA = """
local stock_raw = redis.call("GET", KEYS[1])
if not stock_raw then
    return -3
end
local stock = tonumber(stock_raw)
local qty = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
if stock < qty then
    return -1
end
local bought = tonumber(redis.call("HGET", KEYS[2], ARGV[1]) or "0")
if bought + qty > limit then
    return -2
end
redis.call("DECRBY", KEYS[1], qty)
redis.call("HINCRBY", KEYS[2], ARGV[1], qty)
return 1
"""

# Lua script: release stock back to Redis.
# ARGV[1] = user_id, ARGV[2] = qty, ARGV[3] = "1" to also decrement user count (DB rollback / admin cancel) or "0" to keep user count (customer/timeout cancel).
RELEASE_FLASH_SALE_LUA = """
if redis.call("EXISTS", KEYS[1]) == 1 then
    redis.call("INCRBY", KEYS[1], tonumber(ARGV[2]))
end
if ARGV[3] == "1" and redis.call("EXISTS", KEYS[2]) == 1 then
    local cur = tonumber(redis.call("HGET", KEYS[2], ARGV[1]) or "0")
    local next_val = cur - tonumber(ARGV[2])
    if next_val <= 0 then
        redis.call("HDEL", KEYS[2], ARGV[1])
    else
        redis.call("HSET", KEYS[2], ARGV[1], next_val)
    end
end
return 1
"""


def get_redis_client() -> redis.Redis | None:
    """Trả về Redis client singleton; trả None nếu Redis không khả dụng (Circuit Breaker)."""
    global _redis_client
    if not settings.REDIS_URL:
        return None
    if _redis_client is None:
        try:
            _redis_client = redis.Redis.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                socket_connect_timeout=0.5,
                socket_timeout=0.5,
                retry_on_timeout=False,
            )
            _redis_client.ping()
        except RedisError as exc:
            logger.warning("Redis unavailable, falling back to PostgreSQL: %s", exc)
            _redis_client = None
            return None
    return _redis_client


def reset_redis_client() -> None:
    """Đóng và reset Redis client khi shutdown hoặc test."""
    global _redis_client
    if _redis_client is not None:
        try:
            _redis_client.close()
        except RedisError:
            pass
        _redis_client = None


class FlashSaleRedisService:
    """Quản lý tồn kho & quota Flash Sale trên Redis bằng Lua Script."""

    @staticmethod
    def stock_key(flash_sale_item_id: int) -> str:
        return f"fs:item:{flash_sale_item_id}:stock"

    @staticmethod
    def users_key(flash_sale_item_id: int) -> str:
        return f"fs:item:{flash_sale_item_id}:users"

    @classmethod
    def warmup_item(
        cls,
        flash_sale_item_id: int,
        remaining_stock: int,
        slot_end_at: datetime,
        user_counts: dict[str, int] | None = None,
        client: redis.Redis | None = None,
    ) -> bool:
        """Nạp tồn kho còn lại và lịch sử mua của user vào Redis với TTL theo thời gian kết thúc slot."""
        r = client or get_redis_client()
        if r is None:
            return False
        now = datetime.now(UTC)
        end_utc = slot_end_at if slot_end_at.tzinfo else slot_end_at.replace(tzinfo=UTC)
        ttl_seconds = max(60, int((end_utc - now).total_seconds()) + 3600)
        s_key = cls.stock_key(flash_sale_item_id)
        u_key = cls.users_key(flash_sale_item_id)
        try:
            pipe = r.pipeline()
            pipe.set(s_key, max(0, remaining_stock), ex=ttl_seconds)
            if user_counts:
                pipe.delete(u_key)
                pipe.hset(u_key, mapping={str(k): int(v) for k, v in user_counts.items()})
                pipe.expire(u_key, ttl_seconds)
            pipe.execute()
            return True
        except RedisError as exc:
            logger.warning("Redis warmup_item failed for item %s: %s", flash_sale_item_id, exc)
            return False

    @classmethod
    def reserve_item(
        cls,
        flash_sale_item_id: int,
        user_id: str,
        quantity: int,
        limit_per_user: int,
        client: redis.Redis | None = None,
    ) -> int | None:
        """
        Giữ suất Flash Sale nguyên tử trên Redis.
        Returns:
            1: Thành công
           -1: Hết suất
           -2: Vượt giới hạn mua của user
         None: Redis không khả dụng hoặc chưa warm-up (-3) -> fallback về PostgreSQL
        """
        r = client or get_redis_client()
        if r is None:
            return None
        try:
            res = r.eval(
                RESERVE_FLASH_SALE_LUA,
                2,
                cls.stock_key(flash_sale_item_id),
                cls.users_key(flash_sale_item_id),
                str(user_id),
                int(quantity),
                int(limit_per_user),
            )
            res_int = int(res)
            if res_int == -3:
                return None
            return res_int
        except RedisError as exc:
            logger.warning("Redis reserve_item failed for item %s: %s", flash_sale_item_id, exc)
            return None

    @classmethod
    def release_item(
        cls,
        flash_sale_item_id: int,
        user_id: str,
        quantity: int,
        decrement_user_count: bool = True,
        client: redis.Redis | None = None,
    ) -> None:
        """Hoàn suất Flash Sale trên Redis khi rollback DB hoặc hủy đơn."""
        r = client or get_redis_client()
        if r is None:
            return
        try:
            r.eval(
                RELEASE_FLASH_SALE_LUA,
                2,
                cls.stock_key(flash_sale_item_id),
                cls.users_key(flash_sale_item_id),
                str(user_id),
                int(quantity),
                "1" if decrement_user_count else "0",
            )
        except RedisError as exc:
            logger.warning("Redis release_item failed for item %s: %s", flash_sale_item_id, exc)

    @classmethod
    def delete_item_keys(
        cls, flash_sale_item_id: int, client: redis.Redis | None = None
    ) -> None:
        r = client or get_redis_client()
        if r is None:
            return
        try:
            r.delete(cls.stock_key(flash_sale_item_id), cls.users_key(flash_sale_item_id))
        except RedisError:
            pass
