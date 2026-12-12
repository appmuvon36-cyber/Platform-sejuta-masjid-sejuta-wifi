"""PostgreSQL access through a pooled psycopg connection.

Every unit of work starts a transaction, switches to the least-privilege
api_runtime role with SET LOCAL ROLE, and installs verified request context
transaction-locally. The transaction boundary guarantees role and JWT context
are reset before a pooled connection can be reused by another request.
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from typing import Any

from psycopg import AsyncConnection, OperationalError
from psycopg.errors import InsufficientPrivilege
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool, PoolTimeout

from app.core.db_errors import translate
from app.core.errors import Forbidden, ServiceUnavailable
from app.core.request_context import get_request_id

logger = logging.getLogger("smsw.database")

Row = dict[str, Any]

# Connection exception, insufficient resources, operator intervention.
_UNAVAILABLE_CLASSES = ("08", "53", "57")


class Database:
    def __init__(
        self,
        dsn: str,
        *,
        min_size: int,
        max_size: int,
        expected_login_role: str | None = None,
    ) -> None:
        self._expected_login_role = expected_login_role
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

    async def _activate_runtime_role(
        self, conn: AsyncConnection[Row], claims: Mapping[str, Any] | None
    ) -> None:
        """Activate the least-privilege role, set the request context and verify the
        identity within the current transaction.

        The statements are pipelined so the whole setup costs one network round
        trip; the API and the database are in different regions.
        """
        async with conn.pipeline():
            await conn.execute("set local role api_runtime")
            await conn.execute(
                "select set_config('request.jwt.claims', %s, true),"
                " set_config('request.id', %s, true)",
                (json.dumps(dict(claims or {}), separators=(",", ":")), get_request_id()),
            )
            cursor = await conn.execute(
                "select current_user as current_role, session_user as login_role, "
                "(select rolbypassrls from pg_catalog.pg_roles "
                " where rolname = current_user) as bypass_rls"
            )
        identity = await cursor.fetchone()
        valid = bool(
            identity
            and identity["current_role"] == "api_runtime"
            and identity["bypass_rls"] is False
            and (
                self._expected_login_role is None
                or identity["login_role"] == self._expected_login_role
            )
        )
        if not valid:
            logger.error(
                "database runtime identity verification failed",
                extra={"expected_login_role": self._expected_login_role},
            )
            raise ServiceUnavailable()

    @asynccontextmanager
    async def transaction(
        self, claims: Mapping[str, Any] | None = None
    ) -> AsyncIterator[AsyncConnection[Row]]:
        try:
            async with self._pool.connection() as conn, conn.transaction():
                # smsw_api is NOINHERIT; only the transaction receives api_runtime.
                try:
                    await self._activate_runtime_role(conn, claims)
                except InsufficientPrivilege as exc:
                    # A login role that is not allowed to SET ROLE api_runtime.
                    logger.error(
                        "database runtime role activation denied",
                        extra={"error_type": type(exc).__name__},
                    )
                    raise ServiceUnavailable() from exc
                try:
                    yield conn
                except InsufficientPrivilege as exc:
                    # Raised by guards and RLS inside the unit of work
                    # (FORBIDDEN, IMMUTABLE_FIELDS, ...): a refusal, not an outage.
                    raise (translate(exc) or Forbidden()) from exc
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
        """Readiness probe: require the configured login and runtime identities."""
        try:
            async with self.transaction() as conn:
                await conn.execute("select 1")
            return True
        except ServiceUnavailable:
            return False
