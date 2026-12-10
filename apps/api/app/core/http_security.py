"""Transport-level protections implemented as pure ASGI middleware.

* RequestContextMiddleware: X-Request-ID correlation on every response.
* SecurityHeadersMiddleware: CSP, HSTS, framing, sniffing, referrer, caching.
* RequestGuardMiddleware: body size cap and JSON-only request bodies (raw
  files only on the upload endpoints).
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from ipaddress import IPv4Address, IPv4Network, IPv6Address, IPv6Network, ip_address

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import PayloadTooLarge, UnsupportedMediaType, error_body
from app.core.request_context import normalise_request_id, set_request_id

# The API only ever returns JSON, so the strictest possible policy applies.
API_CONTENT_SECURITY_POLICY = (
    "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
)

_SECURITY_HEADERS: tuple[tuple[str, str], ...] = (
    ("content-security-policy", API_CONTENT_SECURITY_POLICY),
    ("x-content-type-options", "nosniff"),
    ("x-frame-options", "DENY"),
    ("referrer-policy", "no-referrer"),
    ("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ("cross-origin-opener-policy", "same-origin"),
    ("cross-origin-resource-policy", "same-site"),
    ("x-permitted-cross-domain-policies", "none"),
    ("cache-control", "no-store"),
    ("pragma", "no-cache"),
)

_UNSAFE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


class RequestContextMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        request_id = normalise_request_id(Headers(scope=scope).get("x-request-id"))
        set_request_id(request_id)
        scope.setdefault("state", {})["request_id"] = request_id

        async def send_with_id(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)["x-request-id"] = request_id
            await send(message)

        await self.app(scope, receive, send_with_id)


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp, *, hsts: bool) -> None:
        self.app = app
        self.headers: list[tuple[str, str]] = list(_SECURITY_HEADERS)
        if hsts:
            self.headers.append(
                ("strict-transport-security", "max-age=63072000; includeSubDomains; preload")
            )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in self.headers:
                    headers[name] = value
                if "server" in headers:
                    del headers["server"]
            await send(message)

        await self.app(scope, receive, send_with_headers)


async def _send_error(send: Send, status: int, code: str, message: str) -> None:
    body = json.dumps(error_body(code, message)).encode()
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode()),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})


class RequestGuardMiddleware:
    """Reject oversized bodies (declared or streamed) and non-JSON bodies."""

    def __init__(
        self,
        app: ASGIApp,
        *,
        max_body_bytes: int,
        max_upload_bytes: int | None = None,
        upload_path: re.Pattern[str] | None = None,
        upload_media_types: frozenset[str] = frozenset(),
    ) -> None:
        self.app = app
        self.max_body_bytes = max_body_bytes
        self.max_upload_bytes = max_upload_bytes or max_body_bytes
        self.upload_path = upload_path
        self.upload_media_types = upload_media_types

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        method = scope["method"]
        media_type = headers.get("content-type", "").split(";", 1)[0].strip().lower()
        # Raw file bodies are accepted only on the upload endpoints, with an
        # allow-listed media type; the route still verifies the magic bytes.
        is_upload = (
            method == "POST"
            and self.upload_path is not None
            and media_type in self.upload_media_types
            and self.upload_path.fullmatch(scope["path"]) is not None
        )
        limit = self.max_upload_bytes if is_upload else self.max_body_bytes

        declared = headers.get("content-length")
        if declared is not None:
            if not declared.isdigit():
                await _send_error(send, 400, "BAD_REQUEST", "Invalid Content-Length header.")
                return
            if int(declared) > limit:
                await _send_error(send, 413, PayloadTooLarge.code, PayloadTooLarge.message)
                return

        has_body = (declared not in (None, "0")) or "transfer-encoding" in headers
        needs_json = method in _UNSAFE_METHODS and has_body and not is_upload
        if needs_json and media_type != "application/json":
            await _send_error(send, 415, UnsupportedMediaType.code, UnsupportedMediaType.message)
            return

        received = 0
        rejected = False

        async def limited_receive() -> Message:
            nonlocal received, rejected
            if rejected:
                return {"type": "http.disconnect"}
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    # Answer immediately and present a disconnect to the app, so the
                    # oversized stream is never buffered.
                    rejected = True
                    await _send_error(send, 413, PayloadTooLarge.code, PayloadTooLarge.message)
                    return {"type": "http.disconnect"}
            return message

        async def guarded_send(message: Message) -> None:
            if not rejected:
                await send(message)

        await self.app(scope, limited_receive, guarded_send)


def client_ip(
    scope_headers: Iterable[tuple[bytes, bytes]],
    peer: str | None,
    trusted: int,
    cdn_networks: tuple[IPv4Network | IPv6Network, ...] = (),
) -> str:
    """Resolve the client address, trusting only the configured number of proxies.

    When the hop the trusted proxies saw is a configured CDN edge (Cloudflare),
    the CDN's ``CF-Connecting-IP`` header names the visitor. The header is used
    only then, so a request that bypasses the CDN cannot spoof it.
    """
    if trusted <= 0:
        return peer or "unknown"
    forwarded: list[str] = []
    connecting: str | None = None
    for name, value in scope_headers:
        if name == b"x-forwarded-for":
            forwarded.extend(part.strip() for part in value.decode("latin-1").split(","))
        elif name == b"cf-connecting-ip":
            connecting = value.decode("latin-1").strip()
    forwarded = [item for item in forwarded if item]
    if len(forwarded) < trusted:
        return peer or "unknown"
    hop = forwarded[-trusted]
    # Railway's edge records 0.0.0.0 for some connections from the CDN (seen
    # in its HTTP logs for Cloudflare-proxied requests); that hop names nobody.
    hop_address = _parse_ip(hop)
    unspecified = hop_address is not None and hop_address.is_unspecified
    if cdn_networks and connecting and (unspecified or _in_networks(hop, cdn_networks)):
        visitor = _parse_ip(connecting)
        if visitor is not None:
            return str(visitor)
    return hop


def _parse_ip(value: str) -> IPv4Address | IPv6Address | None:
    try:
        return ip_address(value)
    except ValueError:
        return None


def _in_networks(value: str, networks: tuple[IPv4Network | IPv6Network, ...]) -> bool:
    address = _parse_ip(value)
    if address is None:
        return False
    if isinstance(address, IPv6Address) and address.ipv4_mapped is not None:
        address = address.ipv4_mapped
    return any(address.version == net.version and address in net for net in networks)
