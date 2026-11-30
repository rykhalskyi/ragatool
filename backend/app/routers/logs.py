from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
import asyncio
from typing import List
from sqlite3 import Connection

from app.dependencies import get_db, get_message_hub
from app.crud import crud_log
from app.internal.message_hub import MessageHub
from app.schemas.mcp import Message
from datetime import datetime

router = APIRouter()

KEEPALIVE_SECONDS = 15.0

@router.get("/", response_model=List[Message])
def read_logs(n: int = 10, db: Connection = Depends(get_db)):
    """
    Retrieve the latest n log entries.
    """
    return crud_log.get_latest_log_entries(db=db, n=n)

async def event_generator(request: Request, message_hub: MessageHub):
    client_queue = message_hub.register_client()
    # Keep one long-lived poll task across keep-alives. Using asyncio.wait
    # (instead of wait_for) means a timeout never cancels the pending get(),
    # so a message that arrives right at the timeout boundary is not dropped.
    get_task: asyncio.Task | None = None
    try:
        while True:
            # stop when client disconnects
            if await request.is_disconnected():
                break

            if get_task is None:
                get_task = asyncio.ensure_future(client_queue.get())

            done, _ = await asyncio.wait({get_task}, timeout=KEEPALIVE_SECONDS)
            if not done:
                # Keep the connection alive and re-check for disconnects.
                yield ": keep-alive\n\n"
                continue

            message = get_task.result()
            get_task = None
            yield f"data: {message.model_dump_json()}\n\n"

    finally:
        if get_task is not None and not get_task.done():
            get_task.cancel()
            try:
                await get_task
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass
        message_hub.unregister_client(client_queue)


@router.get("/stream")
async def stream(request: Request, message_hub = Depends(get_message_hub)):
    return StreamingResponse(
        event_generator(request, message_hub),
        media_type="text/event-stream"
    )

