"""Integration tests for least-privilege runtime role and pool isolation."""

from __future__ import annotations

from app.core.database import Database
from tests.integration.conftest import _url_for_login_role, pytestmark  # noqa: F401


async def test_runtime_role_is_transaction_local_and_pool_context_is_reset(database: str) -> None:
    db = Database(_url_for_login_role(), min_size=1, max_size=1)
    await db.open()
    try:
        async with db.transaction() as conn:
            cursor = await conn.execute(
                "select current_user as current_role, session_user as login_role"
            )
            identity = await cursor.fetchone()
            assert identity == {"current_role": "api_runtime", "login_role": "smsw_api_it"}

        # Force the same single pooled connection to be checked out without
        # Database.transaction: SET LOCAL ROLE must have disappeared at commit.
        async with db._pool.connection() as conn:
            async with conn.transaction():
                cursor = await conn.execute(
                    "select current_user as current_role, session_user as login_role"
                )
                identity = await cursor.fetchone()
                assert identity == {
                    "current_role": "smsw_api_it",
                    "login_role": "smsw_api_it",
                }

        async with db.transaction() as conn:
            cursor = await conn.execute(
                "select current_user as current_role, session_user as login_role"
            )
            identity = await cursor.fetchone()
            assert identity == {"current_role": "api_runtime", "login_role": "smsw_api_it"}
    finally:
        await db.close()


async def test_production_runtime_rejects_a_different_login_identity(database: str) -> None:
    db = Database(
        _url_for_login_role(),
        min_size=1,
        max_size=1,
        expected_login_role="smsw_api",
    )
    await db.open()
    try:
        assert await db.ping() is False
    finally:
        await db.close()
