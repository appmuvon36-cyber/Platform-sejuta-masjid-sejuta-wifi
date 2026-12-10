"""Fixed-window rate limiting shared by every API instance through Postgres.

Bucket keys are HMAC-SHA256 digests of ``policy:identity`` so raw IP addresses,
emails or user IDs never reach the table. When the store is unreachable the
limiter fails closed (503) rather than silently disabling protection.
"""

from __future__ import annotations

import hashlib
import hmac
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from app.core.database import Database
from app.core.errors import RateLimited


@dataclass(frozen=True, slots=True)
class RatePolicy:
    name: str
    limit: int
    window_seconds: int


# Central catalogue so limits are reviewed in one place.
GLOBAL_PER_IP = RatePolicy("global.ip", limit=600, window_seconds=60)
SESSION_CREATE_PER_IP = RatePolicy("auth.session.create.ip", limit=10, window_seconds=60)
SESSION_CREATE_PER_ACCOUNT = RatePolicy("auth.session.create.account", limit=5, window_seconds=900)
SESSION_REFRESH_PER_IP = RatePolicy("auth.session.refresh.ip", limit=30, window_seconds=60)
MFA_VERIFY_PER_ACTOR = RatePolicy("auth.mfa.verify.actor", limit=5, window_seconds=300)
MFA_CHALLENGE_PER_ACTOR = RatePolicy("auth.mfa.challenge.actor", limit=10, window_seconds=300)
MFA_ENROLL_PER_ACTOR = RatePolicy("auth.mfa.enroll.actor", limit=5, window_seconds=3600)
AUDIT_SEARCH_PER_ACTOR = RatePolicy("admin.audit.search.actor", limit=60, window_seconds=60)
ACCOUNT_CREATE_PER_IP = RatePolicy("auth.account.create.ip", limit=5, window_seconds=3600)
PASSWORD_RECOVERY_PER_IP = RatePolicy("auth.password.recovery.ip", limit=5, window_seconds=3600)
PASSWORD_RECOVERY_PER_ACCOUNT = RatePolicy(
    "auth.password.recovery.account", limit=3, window_seconds=3600
)
PASSWORD_RESET_PER_IP = RatePolicy("auth.password.reset.ip", limit=10, window_seconds=3600)
PASSWORD_CHANGE_PER_ACTOR = RatePolicy("auth.password.change.actor", limit=5, window_seconds=900)
PUBLIC_SEARCH_PER_IP = RatePolicy("public.search.ip", limit=120, window_seconds=60)
INTEREST_SUBMIT_PER_IP = RatePolicy("public.interest.submit.ip", limit=5, window_seconds=3600)
INTEREST_SUBMIT_PER_PHONE = RatePolicy(
    "public.interest.submit.phone", limit=3, window_seconds=86_400
)
RECEIPT_LOOKUP_PER_IP = RatePolicy("public.interest.receipt.ip", limit=30, window_seconds=600)
MOSQUE_REGISTER_PER_ACTOR = RatePolicy("mosque.register.actor", limit=3, window_seconds=86_400)
SPONSOR_APPLICATION_PER_ACTOR = RatePolicy(
    "sponsor.application.actor", limit=5, window_seconds=86_400
)
AD_EVENT_PER_IP = RatePolicy("ads.event.ip", limit=120, window_seconds=60)
FINANCE_WRITE_PER_ACTOR = RatePolicy("finance.write.actor", limit=120, window_seconds=3_600)
TICKET_CREATE_PER_ACTOR = RatePolicy("support.ticket.create.actor", limit=10, window_seconds=3_600)
TICKET_MESSAGE_PER_ACTOR = RatePolicy("support.ticket.message.actor", limit=30, window_seconds=600)


class RateLimiter:
    def __init__(self, db: Database, secret: bytes) -> None:
        self._db = db
        self._secret = secret

    def bucket_key(self, policy: RatePolicy, identity: str) -> str:
        message = f"{policy.name}:{identity}".encode()
        return hmac.new(self._secret, message, hashlib.sha256).hexdigest()

    async def hit(self, policy: RatePolicy, identity: str) -> None:
        now = datetime.now(UTC)
        epoch = int(now.timestamp())
        window_start_epoch = epoch - (epoch % policy.window_seconds)
        window_start = datetime.fromtimestamp(window_start_epoch, UTC)
        expires_at = window_start + timedelta(seconds=policy.window_seconds)
        async with self._db.transaction() as conn:
            cursor = await conn.execute(
                "insert into app.rate_limit_counters (bucket_key, window_start, hits, expires_at)"
                " values (%s, %s, 1, %s)"
                " on conflict (bucket_key, window_start)"
                " do update set hits = app.rate_limit_counters.hits + 1"
                " returning hits",
                (self.bucket_key(policy, identity), window_start, expires_at),
            )
            row = await cursor.fetchone()
        hits = int(row["hits"]) if row else policy.limit + 1
        if hits > policy.limit:
            retry_after = max(1, int((expires_at - now).total_seconds()))
            raise RateLimited(headers={"retry-after": str(retry_after)})

    async def purge_expired(self) -> int:
        # Direct DELETE is intentionally not granted to api_runtime. A narrowly
        # scoped SECURITY DEFINER maintenance function removes only expired
        # counters; the runtime role receives EXECUTE on that function only.
        async with self._db.transaction() as conn:
            cursor = await conn.execute(
                "select app.purge_expired_rate_limit_counters() as deleted_count"
            )
            row = await cursor.fetchone()
            return int(row["deleted_count"]) if row else 0


UPLOAD_PER_ACTOR = RatePolicy("media.upload.actor", limit=60, window_seconds=3_600)
