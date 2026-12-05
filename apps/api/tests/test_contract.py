"""Contract checks that need no database: validation envelope and schema freshness."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.services import Services
from app.main import create_app
from scripts import export_openapi
from tests.conftest import make_settings


@pytest.fixture
def client() -> TestClient:
    services = MagicMock(spec=Services)
    services.limiter = MagicMock()
    services.limiter.hit = AsyncMock()
    services.client_ip = MagicMock(return_value="203.0.113.10")
    return TestClient(create_app(make_settings(), services=services))


def test_validation_error_envelope_never_echoes_input(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/session",
        json={"grant_type": "password", "email": "not-an-email", "password": "Secr3t!pass", "x": 1},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    fields = {(d["field"], d["reason"]) for d in body["error"]["details"]}
    assert ("email", "INVALID_VALUE") in fields
    assert ("x", "UNKNOWN_FIELD") in fields
    assert "Secr3t!pass" not in response.text
    assert "not-an-email" not in response.text


@pytest.mark.parametrize("target", ["https://evil.example", "//evil.example", "/\\evil"])
def test_open_redirect_targets_rejected(client: TestClient, target: str) -> None:
    response = client.post(
        "/api/v1/auth/session",
        json={
            "grant_type": "password",
            "email": "user@example.org",
            "password": "long-enough-password",
            "redirect_to": target,
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["details"] == [
        {"field": "redirect_to", "reason": "INVALID_VALUE"}
    ]


def test_protected_endpoint_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


def test_malformed_authorization_header_rejected(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me", headers={"authorization": "Basic abc"})
    assert response.status_code == 401


def test_generated_client_matches_api_schema() -> None:
    schema_text, types_text = export_openapi.render()
    assert export_openapi.SCHEMA_TARGET.read_text() == schema_text, (
        "packages/api-client/openapi.json is stale: uv run python -m scripts.export_openapi"
    )
    assert export_openapi.TYPES_TARGET.read_text() == types_text
