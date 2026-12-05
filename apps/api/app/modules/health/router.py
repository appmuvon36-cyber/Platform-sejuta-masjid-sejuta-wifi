"""Liveness and readiness probes. They reveal no configuration or versions."""

from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.modules.identity.dependencies import ServicesDep

router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
async def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
async def ready(services: ServicesDep) -> JSONResponse:
    database = await services.db.ping()
    identity = await services.jwks.ready()
    ok = database and identity
    return JSONResponse(
        status_code=200 if ok else 503,
        content={
            "status": "ok" if ok else "degraded",
            "checks": {"database": database, "identity_keys": identity},
        },
    )
