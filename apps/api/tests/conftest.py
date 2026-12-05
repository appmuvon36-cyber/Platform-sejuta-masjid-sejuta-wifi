from __future__ import annotations

from typing import Any

import pytest

from app.core.config import Settings


def make_settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "environment": "test",
        "supabase_url": "https://project-ref.supabase.co",
        "supabase_publishable_key": "sb_publishable_test",
        "database_url": "postgresql://api@localhost:5432/test",
        "csrf_secret": "c" * 48,
        "rate_limit_secret": "r" * 48,
        "household_encryption_key": "a2V5LWZvci10ZXN0cy1vbmx5LTMyLWJ5dGVzLWxvbmc=",
        "household_hmac_secret": "h" * 48,
        "cors_allowed_origins": "https://app.example.org,http://localhost:3000",
        "allowed_hosts": "testserver,api.example.org",
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


@pytest.fixture
def settings() -> Settings:
    return make_settings()
