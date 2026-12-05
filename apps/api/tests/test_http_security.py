"""Transport protections, exercised through the real application stack."""

from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.services import Services
from app.main import create_app
from tests.conftest import make_settings


@pytest.fixture
def client() -> TestClient:
    # Requests below are answered by middleware before any service is touched.
    services = MagicMock(spec=Services)
    return TestClient(create_app(make_settings(), services=services))


def test_security_headers_and_request_id(client: TestClient) -> None:
    response = client.get("/api/v1/health/live", headers={"x-request-id": "abc12345-req"})
    assert response.status_code == 200
    h = response.headers
    assert h["content-security-policy"].startswith("default-src 'none'")
    assert "frame-ancestors 'none'" in h["content-security-policy"]
    assert h["x-content-type-options"] == "nosniff"
    assert h["x-frame-options"] == "DENY"
    assert h["referrer-policy"] == "no-referrer"
    assert h["cache-control"] == "no-store"
    assert h["x-request-id"] == "abc12345-req"
    assert "server" not in h


def test_hsts_only_in_production_like() -> None:
    services = MagicMock(spec=Services)
    prod = TestClient(create_app(make_settings(environment="production"), services=services))
    assert "strict-transport-security" in prod.get("/api/v1/health/live").headers


def test_unsafe_request_id_is_replaced(client: TestClient) -> None:
    response = client.get("/api/v1/health/live", headers={"x-request-id": "bad\r\nx: y"})
    assert response.headers["x-request-id"] != "bad\r\nx: y"
    assert len(response.headers["x-request-id"]) == 36


def test_untrusted_host_rejected(client: TestClient) -> None:
    response = client.get("/api/v1/health/live", headers={"host": "evil.example"})
    assert response.status_code == 400


def test_cors_allows_only_listed_origins(client: TestClient) -> None:
    ok = client.options(
        "/api/v1/auth/me",
        headers={"origin": "https://app.example.org", "access-control-request-method": "GET"},
    )
    assert ok.headers["access-control-allow-origin"] == "https://app.example.org"
    assert ok.headers["access-control-allow-credentials"] == "true"
    bad = client.options(
        "/api/v1/auth/me",
        headers={"origin": "https://evil.example", "access-control-request-method": "GET"},
    )
    assert "access-control-allow-origin" not in bad.headers


def test_non_json_body_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/session", content=b"email=a", headers={"content-type": "text/plain"}
    )
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "BAD_REQUEST"


def test_declared_oversized_body_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/session",
        content=b"{}",
        headers={"content-type": "application/json", "content-length": str(10_000_000)},
    )
    assert response.status_code == 413


def test_streamed_oversized_body_rejected(client: TestClient) -> None:
    def chunks():
        for _ in range(40):
            yield b"x" * 65_536

    response = client.post(
        "/api/v1/auth/session", content=chunks(), headers={"content-type": "application/json"}
    )
    assert response.status_code == 413


def test_unknown_route_uses_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/health/nope")
    body = response.json()
    assert response.status_code == 404
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["request_id"] == response.headers["x-request-id"]


def test_no_interactive_docs_or_schema(client: TestClient) -> None:
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == 404


def test_binary_body_only_on_upload_paths(client: TestClient) -> None:
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
    elsewhere = client.post(
        "/api/v1/support/tickets", content=png, headers={"content-type": "image/png"}
    )
    assert elsewhere.status_code == 415
    html = client.post(
        "/api/v1/admin/content/media", content=b"<html>", headers={"content-type": "text/html"}
    )
    assert html.status_code == 415
    # Allowed through the guard (later layers answer; services are mocks here).
    lenient = TestClient(client.app, raise_server_exceptions=False)
    upload = lenient.post(
        "/api/v1/admin/content/media", content=png, headers={"content-type": "image/png"}
    )
    assert upload.status_code not in (413, 415)


def test_upload_cap_is_separate_from_json_cap() -> None:
    services = MagicMock(spec=Services)
    small = TestClient(
        create_app(
            make_settings(max_request_body_bytes=1_024, max_upload_bytes=65_536), services=services
        ),
        raise_server_exceptions=False,
    )
    body = b"%PDF-" + b"0" * 4_000
    path = f"/api/v1/mosques/{'0' * 8}-0000-4000-8000-{'0' * 12}/documents"
    accepted = small.post(path, content=body, headers={"content-type": "application/pdf"})
    assert accepted.status_code != 413
    too_big = small.post(
        path, content=b"%PDF-" + b"0" * 70_000, headers={"content-type": "application/pdf"}
    )
    assert too_big.status_code == 413
