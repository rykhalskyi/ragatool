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
    try:
        while True:
            # stop when client disconnects
            if await request.is_disconnected():
                break

            try:
                # Await the async queue directly. Never block a threadpool
                # worker here: a leaked blocking get() exhausts the shared
                # default executor and hangs every other asyncio.to_thread call.
                message = await asyncio.wait_for(
                    client_queue.get(), timeout=KEEPALIVE_SECONDS
                )
            except asyncio.TimeoutError:
                # Keep the connection alive and re-check for disconnects.
                yield ": keep-alive\n\n"
                continue

            yield f"data: {message.model_dump_json()}\n\n"

    finally:
        message_hub.unregister_client(client_queue)


@router.get("/stream")
async def stream(request: Request, message_hub = Depends(get_message_hub)):
    return StreamingResponse(
        event_generator(request, message_hub),
        media_type="text/event-stream"
    )

