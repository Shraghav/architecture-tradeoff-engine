"""PostgreSQL connection pool and AsyncPostgresSaver persistence setup."""

import logging
import os
from dotenv import load_dotenv
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from psycopg_pool import AsyncConnectionPool

logger = logging.getLogger(__name__)
load_dotenv(override=True)


async def init_memory() -> tuple[AsyncConnectionPool, AsyncPostgresSaver]:
    """Initialize the async PostgreSQL pool, checkpointer tables, and UI thread table.

    Args:
        None.

    Returns:
        Tuple containing the opened AsyncConnectionPool and AsyncPostgresSaver.

    Raises:
        RuntimeError: If DATABASE_URL is missing or PostgreSQL initialization fails.
    """
    try:
        db_url = os.getenv("DATABASE_URL")
        if not db_url:
            raise ValueError("DATABASE_URL environment variable is required.")

        pool = AsyncConnectionPool(
            conninfo=db_url,
            max_size=10,
            open=False,
            kwargs={"autocommit": True, "prepare_threshold": 0},
        )
        await pool.open()

        checkpointer = AsyncPostgresSaver(pool)
        await checkpointer.setup()

        async with pool.connection() as conn:
            await conn.execute(
                "CREATE TABLE IF NOT EXISTS ui_threads ("
                "thread_id TEXT PRIMARY KEY, "
                "metadata JSONB NOT NULL DEFAULT '{}'::jsonb, "
                "updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
            )
        return pool, checkpointer
    except Exception as exc:
        logger.error("Error in init_memory: %s", exc)
        raise RuntimeError(f"Failed to initialize Postgres memory: {exc}") from exc
