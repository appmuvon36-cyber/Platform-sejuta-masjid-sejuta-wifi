"""Idempotent command execution (API_CONTRACTS §1.2, §15.11).

Critical commands (financial, public create, allocation) require an
``Idempotency-Key`` header. The key, the endpoint and a SHA-256 digest of the
canonical request body are stored in ``app.idempotency_keys`` inside the same
transaction as the business write, so:

* a retry with the same key and body replays the stored response without
  repeating the write;
* the same key with a different body fails with ``IDEMPOTENCY_KEY_REUSED``;
* a failed command leaves no key behind (the transaction rolls back);
* concurrent retries serialize on the unique index and the loser replays.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Awaitable, Callable
from typing import Annotated, Any

from fastapi import Header
from psycopg import AsyncConnection
from pydantic import BaseModel

from app.core.database import Row
from app.core.errors import Conflict
from app.modules.identity.actor import Actor

IdempotencyKey = Annotated[
    str,
    Header(
        alias="Idempotency-Key",
        min_length=8,
        max_length=128,
        pattern=r"^[A-Za-z0-9_\-]{8,128}$",
        description="Client-generated key; retries with the same key replay the first result.",
    ),
]


def request_digest(body: BaseModel | dict[str, Any] | None) -> str:
    if isinstance(body, BaseModel):
        payload: Any = body.model_dump(mode="json")
    else:
        payload = body or {}
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canonical.encode()).hexdigest()


async def run_idempotent[T: BaseModel](
    conn: AsyncConnection[Row],
    *,
    actor: Actor,
    endpoint: str,
    key: str,
    body: BaseModel | dict[str, Any] | None,
    model: type[T],
    command: Callable[[], Awaitable[T]],
) -> T:
    digest = request_digest(body)
    cursor = await conn.execute(
        "insert into app.idempotency_keys (actor_id, endpoint, key, request_hash)"
        " values (%s, %s, %s, %s) on conflict do nothing returning id",
        (actor.profile_id, endpoint, key, digest),
    )
    inserted = await cursor.fetchone()
    if inserted is None:
        cursor = await conn.execute(
            "select request_hash, response_body from app.idempotency_keys"
            " where actor_id = %s and endpoint = %s and key = %s and expires_at > now()",
            (actor.profile_id, endpoint, key),
        )
        existing = await cursor.fetchone()
        if existing is None or existing["request_hash"] != digest:
            raise Conflict(
                "The idempotency key was already used for a different request.",
                code="IDEMPOTENCY_KEY_REUSED",
            )
        if existing["response_body"] is None:
            raise Conflict("The original request is still being processed.", code="CONFLICT")
        return model.model_validate(existing["response_body"])

    result = await command()
    await conn.execute(
        "update app.idempotency_keys set response_status = 200, response_body = %s::jsonb"
        " where id = %s",
        (result.model_dump_json(), inserted["id"]),
    )
    return result
