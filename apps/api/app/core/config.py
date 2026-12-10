"""Runtime configuration, read only from environment variables.

Every value is required unless it has a security-neutral default. Secrets are
never given defaults and never logged.
"""

from __future__ import annotations

import base64
import binascii
import re
from functools import lru_cache
from ipaddress import IPv4Network, IPv6Network, ip_network
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import Field, HttpUrl, PostgresDsn, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

_HOSTNAME = re.compile(r"(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}")


def _parse_origin(value: str) -> str:
    """Accept only bare https origins (or http://localhost for local development)."""
    parts = urlsplit(value.strip())
    if parts.scheme not in {"https", "http"} or not parts.hostname:
        raise ValueError(f"invalid origin: {value!r}")
    if parts.path not in {"", "/"} or parts.query or parts.fragment or parts.username:
        raise ValueError(f"origin must not contain path, query, fragment or credentials: {value!r}")
    if parts.scheme == "http" and parts.hostname not in {"localhost", "127.0.0.1"}:
        raise ValueError(f"plain http origin is only allowed for localhost: {value!r}")
    port = f":{parts.port}" if parts.port else ""
    return f"{parts.scheme}://{parts.hostname}{port}"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="SMSW_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        frozen=True,
        # Validation errors must never echo the environment (secrets) into logs.
        hide_input_in_errors=True,
    )

    environment: Literal["local", "test", "preview", "production"]

    # Supabase project (identity provider). The publishable key is not a secret
    # but it is still provided by environment, never hard-coded.
    supabase_url: HttpUrl
    supabase_publishable_key: SecretStr
    jwt_audience: str = "authenticated"
    jwt_algorithms: Annotated[tuple[str, ...], NoDecode] = ("ES256", "RS256")
    jwks_cache_seconds: int = Field(default=600, ge=60, le=86_400)

    # Postgres connection for the api_runtime login role.
    database_url: PostgresDsn
    database_pool_min: int = Field(default=1, ge=1, le=50)
    database_pool_max: int = Field(default=10, ge=1, le=200)

    # HMAC keys: CSRF token binding and pseudonymous rate-limit bucket keys.
    csrf_secret: SecretStr = Field(min_length=32)
    rate_limit_secret: SecretStr = Field(min_length=32)

    # Browser origins allowed to call the API with credentials.
    cors_allowed_origins: Annotated[tuple[str, ...], NoDecode]
    # Host header allow-list (protects against host header injection).
    allowed_hosts: Annotated[tuple[str, ...], NoDecode]
    # Number of reverse proxies in front of the API whose X-Forwarded-For is trusted.
    trusted_proxy_count: int = Field(default=0, ge=0, le=5)
    # CDN edge ranges (Cloudflare's published IPv4/IPv6 lists) in front of the
    # trusted proxies. When the trusted hop is one of them, CF-Connecting-IP is
    # the visitor. Empty means no CDN header is ever trusted.
    cdn_proxy_networks: Annotated[tuple[IPv4Network | IPv6Network, ...], NoDecode] = ()

    max_request_body_bytes: int = Field(default=1_048_576, ge=1_024, le=10_485_760)

    # Supabase Storage (server side only): secret key used by the API to write
    # objects and sign short-lived download URLs. Optional so the API can run
    # without uploads; upload endpoints then answer 503 (fail closed).
    supabase_secret_key: SecretStr | None = None
    # Cap for binary upload bodies (documents and images), in bytes.
    max_upload_bytes: int = Field(default=10_485_760, ge=65_536, le=10_485_760)

    # Step-up authentication freshness for sensitive operations.
    step_up_max_age_seconds: int = Field(default=600, ge=60, le=3_600)
    mfa_issuer: str = "Sejuta Masjid Sejuta WiFi"

    # Household PII protection (DATABASE_SCHEMA §4.4): AES-256-GCM key for
    # *_ciphertext columns (base64 of 32 random bytes) with its version, and a
    # separate HMAC key for phone/deduplication digests.
    household_encryption_key: SecretStr
    household_key_version: int = Field(default=1, ge=1, le=32_767)
    household_hmac_secret: SecretStr = Field(min_length=32)

    # Hostnames an ad creative may link to (exact match, https only). Empty
    # means no creative can be saved: the allow-list fails closed.
    ad_landing_allowed_hosts: Annotated[tuple[str, ...], NoDecode] = ()

    @model_validator(mode="after")
    def _validate_database_pool_bounds(self) -> Settings:
        if self.database_pool_min > self.database_pool_max:
            raise ValueError("database_pool_min must be less than or equal to database_pool_max")
        return self

    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> tuple[str, ...]:
        if isinstance(value, str):
            items = [item for item in value.split(",") if item.strip()]
        elif isinstance(value, (list, tuple)):
            items = [str(item) for item in value]
        else:
            raise ValueError("cors_allowed_origins must be a comma separated string")
        return tuple(_parse_origin(item) for item in items)

    @field_validator("allowed_hosts", "jwt_algorithms", mode="before")
    @classmethod
    def _split_csv(cls, value: object) -> tuple[str, ...]:
        if isinstance(value, str):
            items = [item.strip() for item in value.split(",") if item.strip()]
        elif isinstance(value, (list, tuple)):
            items = [str(item).strip() for item in value]
        else:
            raise ValueError("expected a comma separated string")
        if not items:
            raise ValueError("at least one value is required")
        return tuple(items)

    @field_validator("cdn_proxy_networks", mode="before")
    @classmethod
    def _split_networks(cls, value: object) -> tuple[IPv4Network | IPv6Network, ...]:
        if isinstance(value, str):
            items = [item.strip() for item in value.split(",") if item.strip()]
        elif isinstance(value, (list, tuple)):
            items = [str(item).strip() for item in value]
        else:
            raise ValueError("expected a comma separated string")
        networks: list[IPv4Network | IPv6Network] = []
        for item in items:
            try:
                networks.append(ip_network(item, strict=True))
            except ValueError as exc:
                raise ValueError(f"invalid network: {item!r}") from exc
        return tuple(networks)

    @field_validator("ad_landing_allowed_hosts", mode="before")
    @classmethod
    def _split_hosts(cls, value: object) -> tuple[str, ...]:
        if isinstance(value, str):
            items = [item.strip().lower() for item in value.split(",") if item.strip()]
        elif isinstance(value, (list, tuple)):
            items = [str(item).strip().lower() for item in value]
        else:
            raise ValueError("expected a comma separated string")
        bad = [item for item in items if not _HOSTNAME.fullmatch(item)]
        if bad:
            raise ValueError(f"invalid hostnames: {bad}")
        return tuple(items)

    @field_validator("jwt_algorithms")
    @classmethod
    def _asymmetric_only(cls, value: tuple[str, ...]) -> tuple[str, ...]:
        allowed = {"ES256", "RS256", "EdDSA"}
        bad = [alg for alg in value if alg not in allowed]
        if bad:
            raise ValueError(f"only asymmetric JWT algorithms are accepted, got {bad}")
        return value

    @field_validator("household_encryption_key")
    @classmethod
    def _aes_256_key(cls, value: SecretStr) -> SecretStr:
        try:
            raw = base64.b64decode(value.get_secret_value(), validate=True)
        except (ValueError, binascii.Error) as exc:
            raise ValueError("household_encryption_key must be base64") from exc
        if len(raw) != 32:
            raise ValueError("household_encryption_key must decode to 32 bytes")
        return value

    @property
    def household_key_bytes(self) -> bytes:
        return base64.b64decode(self.household_encryption_key.get_secret_value())

    @property
    def is_production_like(self) -> bool:
        return self.environment in {"preview", "production"}

    @property
    def jwt_issuer(self) -> str:
        return f"{str(self.supabase_url).rstrip('/')}/auth/v1"

    @property
    def jwks_url(self) -> str:
        return f"{self.jwt_issuer}/.well-known/jwks.json"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
