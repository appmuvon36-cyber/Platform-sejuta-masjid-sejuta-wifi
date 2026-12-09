"""FastAPI application factory for /api/v1."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import Settings, get_settings
from app.core.csrf import CSRF_HEADER
from app.core.database import Database
from app.core.errors import ERROR_RESPONSES, install_error_handlers
from app.core.http_security import (
    RequestContextMiddleware,
    RequestGuardMiddleware,
    SecurityHeadersMiddleware,
)
from app.core.logging import configure_logging
from app.core.pii import PiiProtector
from app.core.rate_limit import RateLimiter
from app.core.services import Services
from app.core.storage import StorageClient
from app.core.uploads import UPLOAD_MEDIA_TYPES, UPLOAD_PATH
from app.modules.advertising.router import campaign_router as ad_campaign_router
from app.modules.advertising.router import inventory_router as ad_inventory_router
from app.modules.advertising.router import public_router as ad_public_router
from app.modules.audit.router import router as audit_router
from app.modules.content.router import admin_router as content_admin_router
from app.modules.content.router import mosque_router as mosque_gallery_router
from app.modules.content.router import public_router as content_public_router
from app.modules.documents.router import router as documents_router
from app.modules.finance.router import router as finance_router
from app.modules.geography.router import router as geography_router
from app.modules.health.router import router as health_router
from app.modules.household.admin import router as household_admin_router
from app.modules.household.router import router as household_router
from app.modules.identity.dependencies import global_rate_limit
from app.modules.identity.router import admin_router as identity_admin_router
from app.modules.identity.router import router as identity_router
from app.modules.identity.supabase_auth import SupabaseAuthClient
from app.modules.identity.tokens import JwksCache, TokenVerifier
from app.modules.mosque.router import router as mosque_router
from app.modules.notifications.router import router as notifications_router
from app.modules.operations.router import router as operations_router
from app.modules.partner.router import allocation_router as provider_allocation_router
from app.modules.partner.router import applicant_router as partner_applicant_router
from app.modules.partner.router import isp_jobs_router as partner_isp_jobs_router
from app.modules.partner.router import router as partner_registry_router
from app.modules.public_catalog.router import router as public_catalog_router
from app.modules.review.router import router as review_router
from app.modules.sponsorship.router import admin_router as sponsorship_admin_router
from app.modules.sponsorship.router import public_router as sponsorship_public_router
from app.modules.sponsorship.router import sponsor_router
from app.modules.support.router import admin_router as support_admin_router
from app.modules.support.router import public_router as help_public_router
from app.modules.support.router import router as support_router

logger = logging.getLogger("smsw.app")

API_PREFIX = "/api/v1"
_PURGE_INTERVAL_SECONDS = 300


def build_services(settings: Settings, http: httpx.AsyncClient) -> Services:
    db = Database(
        str(settings.database_url),
        min_size=settings.database_pool_min,
        max_size=settings.database_pool_max,
        # Production and preview must authenticate as the dedicated NOINHERIT
        # login. SET LOCAL ROLE then scopes api_runtime to each transaction.
        expected_login_role="smsw_api_login" if settings.is_production_like else None,
    )
    jwks = JwksCache(
        settings.jwks_url,
        http,
        cache_seconds=settings.jwks_cache_seconds,
        algorithms=settings.jwt_algorithms,
    )
    return Services(
        settings=settings,
        db=db,
        http=http,
        jwks=jwks,
        verifier=TokenVerifier(jwks, issuer=settings.jwt_issuer, audience=settings.jwt_audience),
        supabase_auth=SupabaseAuthClient(
            str(settings.supabase_url),
            settings.supabase_publishable_key.get_secret_value(),
            http,
        ),
        limiter=RateLimiter(db, settings.rate_limit_secret.get_secret_value().encode()),
        pii=build_pii(settings),
        storage=StorageClient(
            str(settings.supabase_url),
            settings.supabase_secret_key.get_secret_value()
            if settings.supabase_secret_key
            else None,
            http,
        ),
    )


def build_pii(settings: Settings) -> PiiProtector:
    return PiiProtector(
        settings.household_key_bytes,
        settings.household_key_version,
        settings.household_hmac_secret.get_secret_value().encode(),
    )


async def _purge_rate_limits(limiter: RateLimiter) -> None:
    while True:
        await asyncio.sleep(_PURGE_INTERVAL_SECONDS)
        try:
            await limiter.purge_expired()
        except Exception:  # keep the janitor alive; failures are logged
            logger.exception("rate limit purge failed")


def create_app(settings: Settings | None = None, services: Services | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if services is not None:
            app.state.services = services
            yield
            return
        async with httpx.AsyncClient(follow_redirects=False) as http:
            built = build_services(settings, http)
            await built.db.open()
            app.state.services = built
            janitor = asyncio.create_task(_purge_rate_limits(built.limiter))
            try:
                yield
            finally:
                janitor.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await janitor
                await built.db.close()

    app = FastAPI(
        title="Sejuta Masjid Sejuta WiFi API",
        version="1.0.0",
        lifespan=lifespan,
        # Interactive docs load third-party scripts; the schema is exported by
        # scripts/export_openapi.py instead of being served.
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    if services is not None:
        app.state.services = services

    install_error_handlers(app)

    # Order: the last added middleware runs first.
    app.add_middleware(
        RequestGuardMiddleware,
        max_body_bytes=settings.max_request_body_bytes,
        max_upload_bytes=settings.max_upload_bytes,
        upload_path=UPLOAD_PATH,
        upload_media_types=UPLOAD_MEDIA_TYPES,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_allowed_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=[
            "content-type",
            CSRF_HEADER,
            "x-request-id",
            "idempotency-key",
            "authorization",
        ],
        expose_headers=["x-request-id", "retry-after"],
        max_age=600,
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(settings.allowed_hosts))
    app.add_middleware(SecurityHeadersMiddleware, hsts=settings.is_production_like)
    app.add_middleware(RequestContextMiddleware)

    v1 = APIRouter(
        prefix=API_PREFIX,
        dependencies=[Depends(global_rate_limit)],
        responses=ERROR_RESPONSES,
    )
    v1.include_router(identity_router)
    v1.include_router(identity_admin_router)
    v1.include_router(audit_router)
    v1.include_router(geography_router)
    v1.include_router(public_catalog_router)
    v1.include_router(household_router)
    v1.include_router(household_admin_router)
    v1.include_router(mosque_router)
    v1.include_router(documents_router)
    v1.include_router(mosque_gallery_router)
    v1.include_router(content_public_router)
    v1.include_router(content_admin_router)
    v1.include_router(notifications_router)
    v1.include_router(sponsorship_public_router)
    v1.include_router(sponsor_router)
    v1.include_router(sponsorship_admin_router)
    v1.include_router(ad_public_router)
    v1.include_router(ad_campaign_router)
    v1.include_router(ad_inventory_router)
    v1.include_router(finance_router)
    v1.include_router(support_router)
    v1.include_router(support_admin_router)
    v1.include_router(help_public_router)
    v1.include_router(operations_router)
    v1.include_router(partner_registry_router)
    v1.include_router(partner_applicant_router)
    v1.include_router(provider_allocation_router)
    v1.include_router(partner_isp_jobs_router)
    v1.include_router(review_router)
    app.include_router(v1)
    # Probes stay outside the rate limit so orchestrators can always reach them.
    app.include_router(health_router, prefix=API_PREFIX)
    return app
