import time
import uuid

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from app.core.errors import ServiceUnavailable, Unauthenticated
from app.modules.identity.tokens import JwksCache, TokenVerifier
from tests import keys


def _verifier(handler=None) -> tuple[TokenVerifier, list[int]]:
    calls: list[int] = []

    def default(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        return httpx.Response(200, content=keys.jwks_json())

    transport = httpx.MockTransport(handler or default)
    cache = JwksCache(
        keys.ISSUER + "/.well-known/jwks.json",
        httpx.AsyncClient(transport=transport),
        cache_seconds=600,
        algorithms=("ES256", "RS256"),
    )
    return TokenVerifier(cache, issuer=keys.ISSUER, audience="authenticated"), calls


async def test_valid_token() -> None:
    verifier, _ = _verifier()
    sub, sid = uuid.uuid4(), uuid.uuid4()
    now = int(time.time())
    token = keys.make_token(sub, sid, aal="aal2", amr=[{"method": "totp", "timestamp": now}])
    verified = await verifier.verify(token)
    assert verified.subject == sub
    assert verified.session_id == sid
    assert verified.mfa_verified
    assert verified.last_mfa_at() == now


@pytest.mark.parametrize(
    "kwargs",
    [
        {"ttl": -120},
        {"issuer": "https://evil.supabase.co/auth/v1"},
        {"audience": "anon"},
        {"extra": {"role": "service_role"}},
        {"extra": {"sub": "not-a-uuid"}},
    ],
)
async def test_invalid_claims_rejected(kwargs) -> None:
    verifier, _ = _verifier()
    token = keys.make_token(uuid.uuid4(), uuid.uuid4(), **kwargs)
    with pytest.raises(Unauthenticated):
        await verifier.verify(token)


async def test_missing_session_id_rejected() -> None:
    verifier, _ = _verifier()
    now = int(time.time())
    claims = {
        "iss": keys.ISSUER,
        "aud": "authenticated",
        "sub": str(uuid.uuid4()),
        "role": "authenticated",
        "iat": now,
        "exp": now + 60,
    }
    token = jwt.encode(claims, keys._PRIVATE, algorithm="ES256", headers={"kid": keys.KID})
    with pytest.raises(Unauthenticated):
        await verifier.verify(token)


async def test_hs256_token_rejected_even_with_known_kid() -> None:
    verifier, _ = _verifier()
    token = jwt.encode(
        {"sub": str(uuid.uuid4())}, "secret" * 8, algorithm="HS256", headers={"kid": keys.KID}
    )
    with pytest.raises(Unauthenticated):
        await verifier.verify(token)


async def test_token_signed_by_other_key_rejected() -> None:
    verifier, _ = _verifier()
    other = ec.generate_private_key(ec.SECP256R1())
    now = int(time.time())
    claims = {
        "iss": keys.ISSUER,
        "aud": "authenticated",
        "sub": str(uuid.uuid4()),
        "session_id": str(uuid.uuid4()),
        "role": "authenticated",
        "iat": now,
        "exp": now + 60,
    }
    token = jwt.encode(claims, other, algorithm="ES256", headers={"kid": keys.KID})
    with pytest.raises(Unauthenticated):
        await verifier.verify(token)


async def test_unknown_kid_refresh_is_throttled() -> None:
    verifier, calls = _verifier()
    for _ in range(5):
        with pytest.raises(Unauthenticated):
            await verifier.verify(keys.make_token(uuid.uuid4(), uuid.uuid4(), kid="unknown"))
    assert len(calls) == 1


async def test_jwks_outage_is_service_unavailable() -> None:
    verifier, _ = _verifier(lambda request: httpx.Response(500))
    with pytest.raises(ServiceUnavailable):
        await verifier.verify(keys.make_token(uuid.uuid4(), uuid.uuid4()))


@pytest.mark.parametrize("token", ["", "not-a-jwt", "a.b.c", "x" * 9000])
async def test_garbage_rejected(token: str) -> None:
    verifier, _ = _verifier()
    with pytest.raises(Unauthenticated):
        await verifier.verify(token)
