"""Process-wide service objects, created once in the application lifespan."""

from __future__ import annotations

import hashlib
import hmac
import re
from dataclasses import dataclass

import httpx
from fastapi import Request

from app.core.config import Settings
from app.core.database import Database
from app.core.http_security import client_ip
from app.core.pii import PiiProtector
from app.core.rate_limit import RateLimiter
from app.core.storage import StorageClient
from app.modules.identity.supabase_auth import SupabaseAuthClient
from app.modules.identity.tokens import JwksCache, TokenVerifier

_UA_UNSAFE = re.compile(r"[^A-Za-z0-9 ._/();:,+-]")


@dataclass(frozen=True, slots=True)
class Services:
    settings: Settings
    db: Database
    http: httpx.AsyncClient
    jwks: JwksCache
    verifier: TokenVerifier
    supabase_auth: SupabaseAuthClient
    limiter: RateLimiter
    pii: PiiProtector
    storage: StorageClient

    def client_ip(self, request: Request) -> str:
        peer = request.client.host if request.client else None
        return client_ip(
            request.scope.get("headers", []),
            peer,
            self.settings.trusted_proxy_count,
            self.settings.cdn_proxy_networks,
        )

    def ip_hash(self, request: Request) -> str:
        """Pseudonymous, keyed digest of the client address (never store raw IPs)."""
        secret = self.settings.rate_limit_secret.get_secret_value().encode()
        return hmac.new(secret, self.client_ip(request).encode(), hashlib.sha256).hexdigest()[:32]


def user_agent_summary(request: Request) -> str | None:
    raw = request.headers.get("user-agent")
    if not raw:
        return None
    return _UA_UNSAFE.sub("", raw)[:160] or None


def get_services(request: Request) -> Services:
    services: Services = request.app.state.services
    return services
