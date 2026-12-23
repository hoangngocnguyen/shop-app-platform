from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock, patch

from redis.exceptions import RedisError

from src.app.core import redis as redis_mod
from src.app.core.redis import FlashSaleRedisService


def test_get_and_reset_redis_client(monkeypatch):
    redis_mod.reset_redis_client()
    monkeypatch.setattr(redis_mod.settings, "REDIS_URL", "")
    assert redis_mod.get_redis_client() is None

    monkeypatch.setattr(redis_mod.settings, "REDIS_URL", "redis://localhost:6379/0")
    mock_client = MagicMock()
    with patch("src.app.core.redis.redis.Redis.from_url", return_value=mock_client):
        client = redis_mod.get_redis_client()
        assert client is mock_client
        # Second call returns cached singleton without recreating
        assert redis_mod.get_redis_client() is mock_client
        mock_client.ping.assert_called_once()

    # Reset closes client
    redis_mod.reset_redis_client()
    mock_client.close.assert_called_once()
    assert redis_mod._redis_client is None

    # Reset when close raises RedisError
    bad_client = MagicMock()
    bad_client.close.side_effect = RedisError("close error")
    redis_mod._redis_client = bad_client
    redis_mod.reset_redis_client()
    assert redis_mod._redis_client is None

    # Circuit breaker when ping fails
    failing_client = MagicMock()
    failing_client.ping.side_effect = RedisError("conn refused")
    with patch("src.app.core.redis.redis.Redis.from_url", return_value=failing_client):
        assert redis_mod.get_redis_client() is None
        assert redis_mod._redis_client is None


def test_warmup_item_branches():
    end_naive = datetime.now(UTC).replace(tzinfo=None) + timedelta(hours=1)
    end_aware = datetime.now(UTC) + timedelta(hours=1)

    with patch("src.app.core.redis.get_redis_client", return_value=None):
        assert FlashSaleRedisService.warmup_item(1, 10, end_aware) is False

    client = MagicMock()
    pipe = MagicMock()
    client.pipeline.return_value = pipe

    assert (
        FlashSaleRedisService.warmup_item(
            1, 5, end_naive, user_counts={"u1": 2}, client=client
        )
        is True
    )
    pipe.set.assert_called_once()
    pipe.delete.assert_called_once_with("fs:item:1:users")
    pipe.hset.assert_called_once()
    pipe.expire.assert_called_once()
    pipe.execute.assert_called_once()

    pipe.execute.side_effect = RedisError("boom")
    assert FlashSaleRedisService.warmup_item(1, 5, end_aware, client=client) is False


def test_reserve_item_branches():
    with patch("src.app.core.redis.get_redis_client", return_value=None):
        assert FlashSaleRedisService.reserve_item(1, "u1", 1, 2) is None

    client = MagicMock()
    client.eval.return_value = 1
    assert FlashSaleRedisService.reserve_item(1, "u1", 1, 2, client=client) == 1

    client.eval.return_value = -1
    assert FlashSaleRedisService.reserve_item(1, "u1", 1, 2, client=client) == -1

    client.eval.return_value = -2
    assert FlashSaleRedisService.reserve_item(1, "u1", 1, 2, client=client) == -2

    client.eval.return_value = -3
    assert FlashSaleRedisService.reserve_item(1, "u1", 1, 2, client=client) is None

    client.eval.side_effect = RedisError("eval fail")
    assert FlashSaleRedisService.reserve_item(1, "u1", 1, 2, client=client) is None


def test_release_and_delete_item_keys():
    with patch("src.app.core.redis.get_redis_client", return_value=None):
        FlashSaleRedisService.release_item(1, "u1", 1)
        FlashSaleRedisService.delete_item_keys(1)

    client = MagicMock()
    FlashSaleRedisService.release_item(
        1, "u1", 2, decrement_user_count=False, client=client
    )
    assert client.eval.call_args[0][-1] == "0"

    client.eval.side_effect = RedisError("release fail")
    FlashSaleRedisService.release_item(1, "u1", 2, client=client)

    FlashSaleRedisService.delete_item_keys(1, client=client)
    client.delete.assert_called_once_with("fs:item:1:stock", "fs:item:1:users")

    client.delete.side_effect = RedisError("del fail")
    FlashSaleRedisService.delete_item_keys(1, client=client)
