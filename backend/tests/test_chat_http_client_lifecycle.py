"""Regression coverage for the shared Gemini HTTP client's event-loop ownership."""

import asyncio
from unittest.mock import AsyncMock, Mock

from src.app.modules.chat import llm_client


def test_shutdown_does_not_close_a_pool_from_a_closed_event_loop(monkeypatch):
    old_loop = asyncio.new_event_loop()
    old_loop.close()
    stale_client = Mock(is_closed=False, aclose=AsyncMock())
    monkeypatch.setattr(llm_client, "_shared_http_client", stale_client)
    monkeypatch.setattr(llm_client, "_shared_http_client_loop", old_loop)

    asyncio.run(llm_client.close_shared_http_client())

    stale_client.aclose.assert_not_awaited()
    assert llm_client._shared_http_client is None
    assert llm_client._shared_http_client_loop is None


def test_new_loop_replaces_stale_pool(monkeypatch):
    old_loop = asyncio.new_event_loop()
    old_loop.close()
    stale_client = Mock(is_closed=False, aclose=AsyncMock())
    monkeypatch.setattr(llm_client, "_shared_http_client", stale_client)
    monkeypatch.setattr(llm_client, "_shared_http_client_loop", old_loop)

    async def use_client():
        client = llm_client._get_shared_http_client(5)
        assert client is not stale_client
        assert llm_client._shared_http_client_loop is asyncio.get_running_loop()
        await llm_client.close_shared_http_client()
        assert client.is_closed

    asyncio.run(use_client())
    stale_client.aclose.assert_not_awaited()
