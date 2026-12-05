"""CSRF protection for cookie-authenticated requests.

Two independent checks apply to every state-changing request that relies on
browser cookies:

1. Origin check: if the browser sends ``Origin`` it must be in the allow-list.
2. Signed double-submit token: the ``X-CSRF-Token`` header must equal the
   ``__Host-smsw-csrf`` cookie, and the token must carry a valid HMAC bound to
   the current Supabase session ID, so a token planted by a sibling subdomain
   or taken from another session is useless.

Requests authenticated with an ``Authorization: Bearer`` header are not
vulnerable to CSRF (browsers never attach that header automatically).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import uuid

from app.core.errors import Forbidden

CSRF_COOKIE = "__Host-smsw-csrf"
CSRF_HEADER = "x-csrf-token"


def _sign(secret: bytes, session_id: uuid.UUID, nonce: str) -> str:
    digest = hmac.new(secret, f"{session_id}.{nonce}".encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


def issue_token(secret: bytes, session_id: uuid.UUID) -> str:
    nonce = secrets.token_urlsafe(24)
    return f"{nonce}.{_sign(secret, session_id, nonce)}"


def verify_token(
    secret: bytes, session_id: uuid.UUID, header_token: str | None, cookie_token: str | None
) -> None:
    if not header_token or not cookie_token or len(header_token) > 256:
        raise Forbidden("Missing or invalid CSRF token.", code="CSRF_FAILED")
    if not hmac.compare_digest(header_token, cookie_token):
        raise Forbidden("Missing or invalid CSRF token.", code="CSRF_FAILED")
    nonce, _, signature = header_token.partition(".")
    if not nonce or not signature:
        raise Forbidden("Missing or invalid CSRF token.", code="CSRF_FAILED")
    if not hmac.compare_digest(signature, _sign(secret, session_id, nonce)):
        raise Forbidden("Missing or invalid CSRF token.", code="CSRF_FAILED")


def verify_origin(origin: str | None, allowed: tuple[str, ...]) -> None:
    if origin is not None and origin not in allowed:
        raise Forbidden("Request origin is not allowed.", code="ORIGIN_NOT_ALLOWED")
