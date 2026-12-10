"""Test double for the Supabase Auth REST API (external identity provider).

Used only by integration tests through ``httpx.MockTransport``; it issues
tokens signed with the test key in ``tests.keys`` so the real verifier runs.
"""

from __future__ import annotations

import json
import secrets
import time
import uuid
from dataclasses import dataclass, field

import httpx
import jwt

from tests import keys

VALID_TOTP_CODE = "246810"


@dataclass
class _Session:
    user_id: uuid.UUID
    email: str
    session_id: uuid.UUID
    aal: str = "aal1"
    mfa_at: int | None = None


@dataclass
class FakeSupabaseAuth:
    users: dict[str, tuple[str, uuid.UUID]] = field(default_factory=dict)
    factors: dict[uuid.UUID, dict[str, object]] = field(default_factory=dict)
    refresh_tokens: dict[str, _Session] = field(default_factory=dict)
    sessions: dict[uuid.UUID, _Session] = field(default_factory=dict)
    logouts: list[uuid.UUID] = field(default_factory=list)
    signups: list[str] = field(default_factory=list)
    signup_metadata: dict[str, dict[str, object]] = field(default_factory=dict)
    recoveries: list[tuple[str, str]] = field(default_factory=list)
    logout_scopes: list[str] = field(default_factory=list)

    def add_user(self, email: str, password: str, user_id: uuid.UUID) -> None:
        self.users[email] = (password, user_id)

    def recovery_token(self, email: str) -> str:
        """The access token a recovery email link hands to the browser."""
        _, user_id = self.users[email]
        session = _Session(user_id, email, uuid.uuid4())
        self.sessions[session.session_id] = session
        return str(self._issue(session, method="recovery")["access_token"])

    def _issue(self, session: _Session, method: str = "password") -> dict[str, object]:
        now = int(time.time())
        amr = [{"method": method, "timestamp": now}]
        if session.mfa_at is not None:
            amr.append({"method": "totp", "timestamp": session.mfa_at})
        access = keys.make_token(
            session.user_id,
            session.session_id,
            aal=session.aal,
            amr=amr,
            extra={
                "email": session.email,
                "user_metadata": self.signup_metadata.get(session.email, {}),
            },
        )
        refresh = secrets.token_urlsafe(16)
        self.refresh_tokens[refresh] = session
        return {"access_token": access, "refresh_token": refresh, "expires_in": 3600}

    def _session_from(self, request: httpx.Request) -> _Session | None:
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        try:
            claims = jwt.decode(token, options={"verify_signature": False})
        except jwt.PyJWTError:
            return None
        return self.sessions.get(uuid.UUID(claims["session_id"]))

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path.removeprefix("/auth/v1")
        body = json.loads(request.content) if request.content else {}
        if path == "/.well-known/jwks.json":
            return httpx.Response(200, json=keys.jwks())
        if path == "/token" and request.url.params.get("grant_type") == "password":
            known = self.users.get(body.get("email", ""))
            if not known or known[0] != body.get("password"):
                return httpx.Response(400, json={"error_code": "invalid_credentials"})
            session = _Session(known[1], body["email"], uuid.uuid4())
            self.sessions[session.session_id] = session
            return httpx.Response(200, json=self._issue(session))
        if path == "/recover":
            self.recoveries.append(
                (body.get("email", ""), request.url.params.get("redirect_to", ""))
            )
            return httpx.Response(200, json={})
        if path == "/signup":
            if len(body.get("password", "")) < 12:
                return httpx.Response(422, json={"error_code": "weak_password"})
            if body.get("email") in self.users:
                return httpx.Response(422, json={"error_code": "user_already_exists"})
            self.signups.append(body["email"])
            self.signup_metadata[body["email"]] = dict(body.get("data") or {})
            return httpx.Response(200, json={"id": str(uuid.uuid4()), "email": body["email"]})
        if path == "/token" and request.url.params.get("grant_type") == "refresh_token":
            found = self.refresh_tokens.pop(body.get("refresh_token", ""), None)
            if found is None:
                return httpx.Response(400, json={"error_code": "refresh_token_not_found"})
            return httpx.Response(200, json=self._issue(found))
        session = self._session_from(request)
        if session is None:
            return httpx.Response(401, json={"error_code": "bad_jwt"})
        if path == "/logout":
            self.logouts.append(session.session_id)
            self.logout_scopes.append(request.url.params.get("scope", "local"))
            return httpx.Response(204)
        if path == "/user" and request.method == "PUT":
            current = self.users[session.email]
            if body.get("password") == current[0]:
                return httpx.Response(422, json={"error_code": "same_password"})
            self.users[session.email] = (str(body["password"]), current[1])
            return httpx.Response(200, json={"id": str(session.user_id)})
        if path == "/user":
            mine = [
                {"id": str(fid), **{k: v for k, v in f.items() if k != "user_id"}}
                for fid, f in self.factors.items()
                if f["user_id"] == session.user_id
            ]
            return httpx.Response(200, json={"id": str(session.user_id), "factors": mine})
        if path == "/factors" and request.method == "POST":
            factor_id = uuid.uuid4()
            self.factors[factor_id] = {
                "user_id": session.user_id,
                "factor_type": "totp",
                "status": "unverified",
                "friendly_name": body.get("friendly_name"),
            }
            return httpx.Response(
                200,
                json={
                    "id": str(factor_id),
                    "type": "totp",
                    "totp": {"qr_code": "<svg/>", "secret": "JBSWY3DP", "uri": "otpauth://totp/x"},
                },
            )
        if path.startswith("/factors/") and path.endswith("/challenge"):
            return httpx.Response(
                200, json={"id": str(uuid.uuid4()), "expires_at": int(time.time()) + 300}
            )
        if path.startswith("/factors/") and path.endswith("/verify"):
            factor_id = uuid.UUID(path.split("/")[2])
            if body.get("code") != VALID_TOTP_CODE or factor_id not in self.factors:
                return httpx.Response(422, json={"error_code": "mfa_verification_failed"})
            self.factors[factor_id]["status"] = "verified"
            session.aal = "aal2"
            session.mfa_at = int(time.time())
            return httpx.Response(200, json=self._issue(session))
        return httpx.Response(404, json={"error_code": "not_found"})
