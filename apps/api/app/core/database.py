"""PostgreSQL access through a pooled psycopg connection.

Rules enforced here and by lint (ruff S608):
* SQL text is always a constant; values are passed as bound parameters.
* Every unit of work runs in one transaction that first switches to the
  least-privilege ``api_runtime`` database role and publishes the verified
  JWT claims and request ID to the session (``set_config(..., true)``), so RLS
  policies and audit triggers see the real actor. The values are transaction
  local and disappear on commit/rollback, so pooled connections never leak an
  actor to another request.
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from typing import Any

from psycopg import AsyncConnection, OperationalError
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool, PoolTimeout

from app.core.errors import ServiceUnavailable
from app.core.request_context import get_request_id

logger = logging.getLogger("smsw.database")

Row = dict[str, Any]

# Connection exception, insufficient resources, operator intervention.
_UNAVAILABLE_CLASSES = ("08", "53", "57")


class Database:
    def __init__(self, dsn: str, *, min_size: int, max_size: int) -> None:
        self._pool: AsyncConnectionPool[AsyncConnection[Row]] = AsyncConnectionPool(
            conninfo=dsn,
            min_size=min_size,
            max_size=max_size,
            open=False,
            timeout=5.0,
            kwargs={
                "row_factory": dict_row,
                "autocommit": False,
                "application_name": "smsw-api",
                # Supabase's transaction pooler does not support prepared statements.
                "prepare_threshold": None,
            },
        )

    async def open(self) -> None:
        await self._pool.open(wait=False)

    async def close(self) -> None:
        await self._pool.close()

    @asynccontextmanager
    async def transaction(
        self, claims: Mapping[str, Any] | None = None
    ) -> AsyncIterator[AsyncConnection[Row]]:
        try:
            async with self._pool.connection() as conn, conn.transaction():
                # The login role is NOINHERIT; privileges apply only after this.
                await conn.execute("set local role api_runtime")
                await conn.execute(
                    "select set_config('request.jwt.claims', %s, true),"
                    " set_config('request.id', %s, true)",
                    (json.dumps(dict(claims or {}), separators=(",", ":")), get_request_id()),
                )
                yield conn
        except PoolTimeout as exc:
            logger.error("database unavailable", extra={"error_type": type(exc).__name__})
            raise ServiceUnavailable() from exc
        except OperationalError as exc:
            # Class 55 (object not in prerequisite state) carries domain errors
            # raised by workflow functions; only connection/resource failures
            # mean the database is unavailable.
            if exc.sqlstate and not exc.sqlstate.startswith(_UNAVAILABLE_CLASSES):
                raise
            logger.error("database unavailable", extra={"error_type": type(exc).__name__})
            raise ServiceUnavailable() from exc

    async def ping(self) -> bool:
        try:
            async with self._pool.connection(timeout=2.0) as conn:
                await conn.execute("select 1")
            return True
        except (PoolTimeout, OperationalError):
            return False
