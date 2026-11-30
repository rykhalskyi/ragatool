import asyncio
from sqlite3 import Connection
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import StreamingResponse

from app.dependencies import get_db
from app.internal.agent import llm_client, profiles, service
from app.internal.auth import get_current_user
from app.internal.rate_limit import SlidingWindowRateLimiter
from app.schemas.agent import (
    AgentChatRequest,
    AgentChatResponse,
    AgentStreamEvent,
    LlmProfileActivate,
    LlmProfileCreate,
    LlmProfileOut,
    LlmProfileTestResult,
    LlmProfileUpdate,
    LlmProviderOut,
)

router = APIRouter()

_CHAT_LIMITER = SlidingWindowRateLimiter(max_events=30, window_seconds=60)
_PROFILE_TEST_LIMITER = SlidingWindowRateLimiter(max_events=60, window_seconds=60)
STREAM_KEEPALIVE_SECONDS = 15.0


def _rate_limit_key(request: Request) -> str:
    user = get_current_user(request)
    if user is not None:
        return f"user:{user['id']}"
    client = request.client
    return f"ip:{client.host}" if client else "ip:unknown"


def _enforce_rate_limit(
    limiter: SlidingWindowRateLimiter, request: Request, detail: str
) -> None:
    retry_after = limiter.consume(_rate_limit_key(request))
    if retry_after:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=detail,
            headers={"Retry-After": str(retry_after)},
        )


@router.get("/providers", response_model=List[LlmProviderOut])
def list_providers() -> List[LlmProviderOut]:
    return profiles.list_providers()


@router.get("/profiles", response_model=List[LlmProfileOut])
def list_profiles(db: Connection = Depends(get_db)) -> List[LlmProfileOut]:
    return profiles.list_profiles(db)


@router.post("/profiles", response_model=LlmProfileOut, status_code=201)
def create_profile(
    payload: LlmProfileCreate, db: Connection = Depends(get_db)
) -> LlmProfileOut:
    try:
        return profiles.create_profile(db, payload)
    except profiles.ProfileValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        raise HTTPException(status_code=500, detail="Could not save the LLM profile.")


@router.patch("/profiles/{profile_id}", response_model=LlmProfileOut)
def update_profile(
    profile_id: str, payload: LlmProfileUpdate, db: Connection = Depends(get_db)
) -> LlmProfileOut:
    try:
        return profiles.update_profile(db, profile_id, payload)
    except profiles.ProfileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except profiles.ProfileValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        raise HTTPException(status_code=500, detail="Could not update the LLM profile.")


@router.delete("/profiles/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_profile(profile_id: str, db: Connection = Depends(get_db)) -> Response:
    try:
        profiles.delete_profile(db, profile_id)
    except profiles.ProfileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/profiles/{profile_id}/activate", response_model=LlmProfileOut)
def activate_profile(
    profile_id: str,
    payload: LlmProfileActivate,
    db: Connection = Depends(get_db),
) -> LlmProfileOut:
    try:
        return profiles.activate_profile(db, profile_id, payload.active)
    except profiles.ProfileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/profiles/{profile_id}/test", response_model=LlmProfileTestResult)
async def test_profile(
    profile_id: str, request: Request, db: Connection = Depends(get_db)
) -> LlmProfileTestResult:
    _enforce_rate_limit(
        _PROFILE_TEST_LIMITER, request, "Too many connection tests. Try again shortly."
    )
    try:
        profile = profiles.get_raw_profile(db, profile_id)
        api_key = profiles.decrypt_profile_key(profile)
    except profiles.ProfileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except profiles.ProfileValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return await llm_client.test_connection(profile, api_key)


@router.post("/chat", response_model=AgentChatResponse)
async def chat(
    payload: AgentChatRequest, request: Request, db: Connection = Depends(get_db)
) -> AgentChatResponse:
    _enforce_rate_limit(
        _CHAT_LIMITER, request, "Too many agent requests. Try again shortly."
    )
    try:
        return await service.run_chat(db, payload)
    except service.AgentConfigurationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except profiles.ProfileValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except service.AgentBusyError as exc:
        raise HTTPException(status_code=429, detail=str(exc))
    except llm_client.LlmProviderError as exc:
        if exc.kind in {"auth", "blocked_url"}:
            status_code = 400
        elif exc.kind == "rate_limit":
            status_code = 429
        else:
            status_code = 502
        raise HTTPException(status_code=status_code, detail=str(exc))


async def _sse_event_stream(
    events, request: Request
):
    """Relay agent events as Server-Sent Events with periodic keep-alives.

    The agent generator is pumped into a queue so a keep-alive timeout never
    cancels the in-flight generator (which would abort a running tool call).
    """
    queue: asyncio.Queue[AgentStreamEvent | None] = asyncio.Queue()

    async def pump() -> None:
        try:
            async for event in events:
                await queue.put(event)
        finally:
            await queue.put(None)

    pump_task = asyncio.create_task(pump())
    try:
        while True:
            if await request.is_disconnected():
                break
            try:
                event = await asyncio.wait_for(
                    queue.get(), timeout=STREAM_KEEPALIVE_SECONDS
                )
            except asyncio.TimeoutError:
                yield ": keep-alive\n\n"
                continue
            if event is None:
                break
            yield f"data: {event.model_dump_json()}\n\n"
    finally:
        pump_task.cancel()
        try:
            await pump_task
        except (asyncio.CancelledError, Exception):  # noqa: BLE001
            pass
        try:
            await events.aclose()
        except Exception:  # noqa: BLE001
            pass


@router.post("/chat/stream")
async def chat_stream(
    payload: AgentChatRequest, request: Request, db: Connection = Depends(get_db)
):
    _enforce_rate_limit(
        _CHAT_LIMITER, request, "Too many agent requests. Try again shortly."
    )
    return StreamingResponse(
        _sse_event_stream(service.run_chat_stream(db, payload), request),
        media_type="text/event-stream",
    )
