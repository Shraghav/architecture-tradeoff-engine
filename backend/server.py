"""Minimal FastAPI server exposing LangGraph streaming and Postgres thread persistence."""

import asyncio
from contextlib import asynccontextmanager
import json
import logging
import os
import sys
import uuid

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langgraph.types import Command
from psycopg.rows import dict_row

from agents import build_decision_engine_graph
from memory import init_memory

logger = logging.getLogger(__name__)


def _json_default(obj):
    """Serialize Pydantic/LangChain objects cleanly to JSON-compatible dicts or strings.

    Args:
        obj: Any Python object encountered during JSON serialization.

    Returns:
        JSON-serializable dict or string representation.

    Raises:
        None.
    """
    return obj.model_dump() if hasattr(obj, "model_dump") else str(obj)


@asynccontextmanager
async def lifespan(fastapi_app: FastAPI):
    """Manage PostgreSQL connection pool and compiled graph lifecycle.

    Args:
        fastapi_app: Active FastAPI application instance.

    Yields:
        None while server handles requests.

    Raises:
        RuntimeError: If Postgres initialization or graph compilation fails.
    """
    pool, checkpointer = await init_memory()
    fastapi_app.state.pool = pool
    fastapi_app.state.checkpointer = checkpointer
    fastapi_app.state.graph = build_decision_engine_graph(checkpointer=checkpointer)
    try:
        yield
    finally:
        await pool.close()


app = FastAPI(title="Decision Engine API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ALLOW_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/ok")
@app.get("/info")
async def health():
    """Return server health status for Render and LangGraph SDK clients.

    Args:
        None.

    Returns:
        Dictionary indicating server readiness.

    Raises:
        None.
    """
    return {"ok": True, "version": "0.1.0", "flags": {}}


@app.post("/threads")
async def create_thread(request: Request):
    """Create a persistent conversation thread in PostgreSQL.

    Args:
        request: Incoming FastAPI request with optional thread_id and metadata.

    Returns:
        Created thread record compatible with LangGraph SDK.

    Raises:
        HTTPException: If database insertion fails.
    """
    try:
        body = await request.json() if await request.body() else {}
        thread_id = body.get("thread_id") or str(uuid.uuid4())
        metadata = body.get("metadata") or {}
        async with app.state.pool.connection() as conn:
            async with conn.cursor(row_factory=dict_row) as cur:
                await cur.execute(
                    "INSERT INTO ui_threads (thread_id, metadata) VALUES (%s, %s::jsonb) "
                    "ON CONFLICT (thread_id) DO UPDATE SET updated_at = now() "
                    "RETURNING thread_id, metadata, updated_at",
                    (thread_id, json.dumps(metadata)),
                )
                row = await cur.fetchone()
        return {**row, "updated_at": row["updated_at"].isoformat(), "values": {}}
    except Exception as exc:
        logger.error("Error in create_thread: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/threads/search")
async def search_threads(request: Request):
    """Search saved conversation threads and attach their latest checkpoint values.

    Args:
        request: Incoming FastAPI request with optional metadata filter and limit.

    Returns:
        List of saved threads ordered by most recently updated.

    Raises:
        HTTPException: If querying PostgreSQL or reading thread state fails.
    """
    try:
        body = await request.json() if await request.body() else {}
        metadata = body.get("metadata") or {}
        limit = int(body.get("limit") or 25)
        async with app.state.pool.connection() as conn:
            async with conn.cursor(row_factory=dict_row) as cur:
                await cur.execute(
                    "SELECT thread_id, metadata, updated_at FROM ui_threads "
                    "WHERE metadata @> %s::jsonb ORDER BY updated_at DESC LIMIT %s",
                    (json.dumps(metadata), limit),
                )
                rows = await cur.fetchall()

        results = []
        for row in rows:
            state = await app.state.graph.aget_state({"configurable": {"thread_id": row["thread_id"]}})
            results.append({
                "thread_id": row["thread_id"],
                "metadata": row["metadata"],
                "updated_at": row["updated_at"].isoformat(),
                "values": json.loads(json.dumps(state.values or {}, default=_json_default)),
            })
        return results
    except Exception as exc:
        logger.error("Error in search_threads: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/threads/{thread_id}")
@app.get("/threads/{thread_id}/state")
async def get_thread_state(thread_id: str):
    """Fetch the current checkpointed state and pending interrupts for a thread.

    Args:
        thread_id: Target conversation thread ID.

    Returns:
        Serialized thread state snapshot compatible with useStream.

    Raises:
        HTTPException: If reading state from PostgreSQL fails.
    """
    try:
        state = await app.state.graph.aget_state({"configurable": {"thread_id": thread_id}})
        payload = {
            "thread_id": thread_id,
            "values": state.values or {},
            "next": list(state.next),
            "tasks": [
                {"id": t.id, "name": t.name, "interrupts": list(t.interrupts)}
                for t in state.tasks
            ],
        }
        return json.loads(json.dumps(payload, default=_json_default))
    except Exception as exc:
        logger.error("Error in get_thread_state: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.delete("/threads/{thread_id}")
async def delete_thread(thread_id: str):
    """Delete a thread's metadata and all LangGraph checkpoints from PostgreSQL.

    Args:
        thread_id: Target conversation thread ID.

    Returns:
        Confirmation dictionary with the deleted thread ID.

    Raises:
        HTTPException: If deletion fails.
    """
    try:
        async with app.state.pool.connection() as conn:
            await conn.execute("DELETE FROM ui_threads WHERE thread_id = %s", (thread_id,))
        await app.state.checkpointer.adelete_thread(thread_id)
        return {"deleted": thread_id}
    except Exception as exc:
        logger.error("Error in delete_thread: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/threads/{thread_id}/runs/stream")
async def stream_run(thread_id: str, request: Request):
    """Execute or resume a LangGraph run and stream SSE updates to the frontend.

    Args:
        thread_id: Active conversation thread ID.
        request: Incoming FastAPI request containing input or command resume payload.

    Returns:
        Server-Sent Events StreamingResponse for @langchain/react useStream.

    Raises:
        HTTPException: If the request payload cannot be parsed.
    """
    try:
        body = await request.json()
        resume = (body.get("command") or {}).get("resume")
        graph_input = Command(resume=resume) if resume is not None else body.get("input")
        config = {"configurable": {"thread_id": thread_id}}

        async def event_stream():
            try:
                async with app.state.pool.connection() as conn:
                    await conn.execute(
                        "UPDATE ui_threads SET updated_at = now() WHERE thread_id = %s",
                        (thread_id,),
                    )
                yield f"event: metadata\ndata: {json.dumps({'run_id': str(uuid.uuid4())})}\n\n"
                async for ns, mode, chunk in app.state.graph.astream(
                    graph_input,
                    config,
                    stream_mode=["values", "messages", "updates"],
                    subgraphs=True,
                ):
                    event_name = f"{mode}|{'|'.join(ns)}" if ns else mode
                    yield f"event: {event_name}\ndata: {json.dumps(chunk, default=_json_default)}\n\n"
                yield "event: end\ndata: {}\n\n"
            except Exception as stream_exc:
                logger.error("Error in stream_run: %s", stream_exc)
                yield f"event: error\ndata: {json.dumps({'message': str(stream_exc)})}\n\n"

        return StreamingResponse(event_stream(), media_type="text/event-stream")
    except Exception as exc:
        logger.error("Error starting stream_run: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc
