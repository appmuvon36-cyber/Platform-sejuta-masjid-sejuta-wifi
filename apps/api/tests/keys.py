"""Test-only signing key that stands in for the Supabase Auth issuer."""

from __future__ import annotations

import json
import time
import uuid
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

ISSUER = "https://project-ref.supabase.co/auth/v1"
KID = "test-key-1"
_PRIVATE = ec.generate_private_key(ec.SECP256R1())


def jwks() -> dict[str, Any]:
    public = jwt.algorithms.ECAlgorithm.to_jwk(_PRIVATE.public_key(), as_dict=True)
    public.update({"kid": KID, "alg": "ES256", "use": "sig"})
    return {"keys": [public]}


def jwks_json() -> bytes:
    return json.dumps(jwks()).encode()


def make_token(
    subject: uuid.UUID,
    session_id: uuid.UUID,
    *,
    aal: str = "aal1",
    amr: list[dict[str, Any]] | None = None,
    ttl: int = 3600,
    issuer: str = ISSUER,
    audience: str = "authenticated",
    kid: str = KID,
    extra: dict[str, Any] | None = None,
) -> str:
    now = int(time.time())
    claims: dict[str, Any] = {
        "iss": issuer,
        "aud": audience,
        "sub": str(subject),
        "session_id": str(session_id),
        "role": "authenticated",
        "aal": aal,
        "amr": amr if amr is not None else [{"method": "password", "timestamp": now}],
        "iat": now,
        "exp": now + ttl,
    }
    claims.update(extra or {})
    return jwt.encode(claims, _PRIVATE, algorithm="ES256", headers={"kid": kid})
