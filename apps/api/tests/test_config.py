import pytest
from pydantic import ValidationError

from tests.conftest import make_settings


def test_origins_are_normalised(settings) -> None:
    assert settings.cors_allowed_origins == ("https://app.example.org", "http://localhost:3000")
    assert settings.jwt_issuer == "https://project-ref.supabase.co/auth/v1"
    assert settings.jwks_url.endswith("/auth/v1/.well-known/jwks.json")


@pytest.mark.parametrize(
    "origin",
    ["http://app.example.org", "https://app.example.org/path", "ftp://x", "https://u:p@x.org", "*"],
)
def test_unsafe_origins_rejected(origin: str) -> None:
    with pytest.raises(ValidationError):
        make_settings(cors_allowed_origins=origin)


def test_symmetric_jwt_algorithms_rejected() -> None:
    with pytest.raises(ValidationError):
        make_settings(jwt_algorithms="HS256")


def test_short_secrets_rejected() -> None:
    with pytest.raises(ValidationError):
        make_settings(csrf_secret="short")
