"""Stable error codes and the standard error envelope (API_CONTRACTS §1.4, §13)."""

from __future__ import annotations

import logging
from collections.abc import Sequence
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.request_context import get_request_id

logger = logging.getLogger("smsw.errors")


class AppError(Exception):
    """An expected failure that maps to a documented error code."""

    status_code: int = 500
    code: str = "INTERNAL_ERROR"
    message: str = "An unexpected error occurred."

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        details: Sequence[dict[str, str]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        self.message = message or self.message
        self.code = code or self.code
        self.details = list(details or [])
        self.headers = headers or {}
        super().__init__(self.message)


class BadRequest(AppError):
    status_code, code, message = 400, "BAD_REQUEST", "The request is malformed."


class Unauthenticated(AppError):
    status_code, code, message = 401, "UNAUTHENTICATED", "Authentication is required."


class Forbidden(AppError):
    status_code, code, message = 403, "FORBIDDEN", "You do not have access to this resource."


class NotFound(AppError):
    status_code, code, message = 404, "NOT_FOUND", "The resource was not found."


class Conflict(AppError):
    status_code, code, message = 409, "CONFLICT", "The request conflicts with the current state."


class PayloadTooLarge(AppError):
    status_code, code, message = 413, "BAD_REQUEST", "The request body is too large."


class UnsupportedMediaType(AppError):
    status_code, code, message = 415, "BAD_REQUEST", "The request content type is not supported."


class ValidationFailed(AppError):
    status_code, code, message = 422, "VALIDATION_ERROR", "One or more fields are invalid."


class AccountLocked(AppError):
    status_code, code, message = 423, "ACCOUNT_LOCKED", "The account is temporarily locked."


class StepUpRequired(AppError):
    status_code, code, message = 428, "STEP_UP_REQUIRED", "Stronger authentication is required."


class RateLimited(AppError):
    status_code, code, message = 429, "RATE_LIMITED", "Too many requests. Please try again later."


class UpstreamError(AppError):
    status_code, code, message = 502, "UPSTREAM_ERROR", "An upstream provider failed."


class ServiceUnavailable(AppError):
    status_code, code, message = (
        503,
        "SERVICE_UNAVAILABLE",
        "The service is temporarily unavailable.",
    )


class ErrorDetail(BaseModel):
    field: str
    reason: str


class ErrorPayload(BaseModel):
    code: str
    message: str
    details: list[ErrorDetail]
    request_id: str


class ErrorEnvelope(BaseModel):
    error: ErrorPayload


ERROR_RESPONSES: dict[int | str, dict[str, Any]] = {
    status: {"model": ErrorEnvelope}
    for status in (400, 401, 403, 404, 409, 413, 415, 422, 423, 428, 429, 500, 502, 503)
}


def error_body(code: str, message: str, details: Sequence[dict[str, str]] = ()) -> dict[str, Any]:
    return {
        "error": {
            "code": code,
            "message": message,
            "details": list(details),
            "request_id": get_request_id(),
        }
    }


def _reason_for(error_type: str) -> str:
    mapping = {
        "missing": "REQUIRED",
        "extra_forbidden": "UNKNOWN_FIELD",
        "string_too_short": "TOO_SHORT",
        "string_too_long": "TOO_LONG",
        "string_pattern_mismatch": "INVALID_FORMAT",
        "value_error": "INVALID_VALUE",
        "uuid_parsing": "INVALID_FORMAT",
        "uuid_type": "INVALID_FORMAT",
        "json_invalid": "INVALID_JSON",
        "literal_error": "NOT_ALLOWED",
        "enum": "NOT_ALLOWED",
    }
    if error_type in mapping:
        return mapping[error_type]
    if error_type.endswith("_type") or error_type.endswith("_parsing"):
        return "INVALID_TYPE"
    if error_type.startswith(("greater_than", "less_than")):
        return "OUT_OF_RANGE"
    return "INVALID_VALUE"


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(exc.code, exc.message, exc.details),
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Never echo the submitted value back: it may contain PII or payloads.
        details = []
        for err in exc.errors():
            location = [str(part) for part in err.get("loc", ()) if part not in ("body",)]
            details.append(
                {"field": ".".join(location) or "body", "reason": _reason_for(str(err.get("type")))}
            )
        return JSONResponse(
            status_code=422,
            content=error_body("VALIDATION_ERROR", ValidationFailed.message, details[:50]),
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = {
            401: "UNAUTHENTICATED",
            403: "FORBIDDEN",
            404: "NOT_FOUND",
            405: "BAD_REQUEST",
            413: "BAD_REQUEST",
            429: "RATE_LIMITED",
        }.get(exc.status_code, "BAD_REQUEST" if exc.status_code < 500 else "INTERNAL_ERROR")
        message = {
            404: NotFound.message,
            405: "The method is not allowed for this resource.",
        }.get(exc.status_code, "The request could not be processed.")
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(code, message),
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled error", extra={"error_type": type(exc).__name__})
        return JSONResponse(status_code=500, content=error_body("INTERNAL_ERROR", AppError.message))
