import asyncio
from datetime import datetime

import pytest

from app.routers.logs import event_generator
from app.schemas.mcp import Message


class _FakeRequest:
    async def is_disconnected(self) -> bool:
        return False


class _FakeHub:
    def __init__(self, queue: asyncio.Queue):
        self.queue = queue
        self.unregistered = None

    def register_client(self):
        return self.queue

    def unregister_client(self, q):
        self.unregistered = q


def _message(index: int) -> Message:
    return Message(
        id=f"test-uuid-{index}",
        timestamp=datetime.now(),
        collectionId=f"col{index}",
        collectionName=f"Collection {index}",
        topic="LOG",
        message=f"Test log message {index}",
    )


@pytest.mark.asyncio
async def test_event_generator_streams_messages_and_unregisters():
    queue: asyncio.Queue = asyncio.Queue()
    first = _message(1)
    second = _message(2)
    await queue.put(first)
    await queue.put(second)

    hub = _FakeHub(queue)
    stream = event_generator(_FakeRequest(), hub)

    assert await stream.__anext__() == f"data: {first.model_dump_json()}\n\n"
    assert await stream.__anext__() == f"data: {second.model_dump_json()}\n\n"

    await stream.aclose()
    assert hub.unregistered is queue


@pytest.mark.asyncio
async def test_event_generator_sends_keepalive_when_idle(monkeypatch):
    import app.routers.logs as logs

    monkeypatch.setattr(logs, "KEEPALIVE_SECONDS", 0.01)

    hub = _FakeHub(asyncio.Queue())
    stream = event_generator(_FakeRequest(), hub)

    assert await stream.__anext__() == ": keep-alive\n\n"

    await stream.aclose()
    assert hub.unregistered is hub.queue
