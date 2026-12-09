"""Translate database-raised domain errors into the API error envelope.

Workflow functions and guards raise ``CODE: detail`` messages (see
``infra/supabase/README.md``). Only the leading code is used; database text is
never forwarded to clients.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Iterator
from contextlib import contextmanager

from psycopg import errors as pg_errors

from app.core.errors import (
    AppError,
    Conflict,
    Forbidden,
    NotFound,
    ServiceUnavailable,
    Unauthenticated,
    ValidationFailed,
)

logger = logging.getLogger("smsw.db_errors")

_CODE = re.compile(r"^([A-Z][A-Z_]{2,63})\b")

_VALIDATION = {
    "VALIDATION_ERROR",
    "TERMS_NOT_ACKNOWLEDGED",
    "CONSENT_REQUIRED",
    "NOTICE_VERSION_INVALID",
    "LOCATION_NOT_ELIGIBLE",
    "LOCATION_PIN_REQUIRED",
    "REGION_CODE_INVALID",
    "REGION_CODE_REQUIRED",
    "LEDGER_UNBALANCED",
    "PACKAGE_NOT_AVAILABLE",
}
_CONFLICT = {
    "DUPLICATE_INTEREST",
    "INVALID_STATE_TRANSITION",
    "IMMUTABLE_FIELDS",
    "MOSQUE_NOT_VERIFIED",
    "MOSQUE_REGION_REQUIRED",
    "ELIGIBILITY_AREA_REQUIRED",
    "TARGET_NOT_REACHED",
    "ALLOCATION_EXCEEDS_FUNDS",
    "DUAL_APPROVAL_REQUIRED",
    "ADVERTISER_NOT_VERIFIED",
    "SPONSORSHIP_NOT_ACTIVE",
}
_FIELDS = {
    "CONSENT_REQUIRED": "consents",
    "REGION_CODE_INVALID": "address",
    "REGION_CODE_REQUIRED": "address",
    "LOCATION_NOT_ELIGIBLE": "address",
    "LOCATION_PIN_REQUIRED": "address",
    "NOTICE_VERSION_INVALID": "privacy_notice_version",
    "PACKAGE_NOT_AVAILABLE": "program_package_code",
}
_RENAMED = {"CAMPAIGN_NOT_ACCEPTING": "CAMPAIGN_NOT_ACCEPTING_INTEREST"}
_MESSAGES = {
    "DUPLICATE_INTEREST": "This household has already registered interest for this campaign.",
    "CAMPAIGN_NOT_ACCEPTING_INTEREST": "This campaign is not accepting interest submissions.",
    "LOCATION_NOT_ELIGIBLE": "The address is outside the campaign eligibility area.",
    "CONSENT_REQUIRED": "Required consents were not given.",
    "REGION_CODE_INVALID": "The administrative area codes are not recognised.",
    "LOCATION_PIN_REQUIRED": "The house location pin is required.",
    "PACKAGE_NOT_AVAILABLE": "The chosen internet package is not available.",
    "PRIVACY_CONFIGURATION_MISSING": "Interest submissions are not open yet.",
    "MOSQUE_NOT_VERIFIED": "The mosque must be verified first.",
    "MOSQUE_REGION_REQUIRED": "The mosque must be assigned to a region first.",
    "INVALID_STATE_TRANSITION": "This action is not allowed in the current state.",
    "ALLOCATION_EXCEEDS_FUNDS": "Approved allocations would exceed the funds received.",
    "DUAL_APPROVAL_REQUIRED": "This change needs an approved ledger adjustment.",
    "LEDGER_UNBALANCED": "Debit and credit lines must balance.",
    "ADVERTISER_NOT_VERIFIED": "The advertiser must be verified before publishing.",
    "SPONSORSHIP_NOT_ACTIVE": "The sponsorship agreement is not active.",
    "SELF_APPROVAL_FORBIDDEN": "A different person must approve this action.",
}


def translate(exc: Exception) -> AppError | None:
    """Map a psycopg error to an AppError, or None when it is not a known domain error."""
    if not isinstance(exc, pg_errors.Error):
        return None
    primary = (exc.diag.message_primary or "") if exc.diag else ""
    match = _CODE.match(primary)
    code = _RENAMED.get(match.group(1), match.group(1)) if match else None
    message = _MESSAGES.get(code or "")

    if code in _VALIDATION:
        field = _FIELDS.get(code or "", "request")
        return ValidationFailed(message, code=code, details=[{"field": field, "reason": code}])
    if code in _CONFLICT or code == "CAMPAIGN_NOT_ACCEPTING_INTEREST":
        return Conflict(message, code=code)
    if code == "PRIVACY_CONFIGURATION_MISSING":
        return ServiceUnavailable(message, code=code)
    if code == "UNAUTHENTICATED":
        return Unauthenticated()
    if code == "SELF_APPROVAL_FORBIDDEN":
        return Forbidden(message, code=code)
    if code == "FORBIDDEN" or isinstance(exc, pg_errors.InsufficientPrivilege):
        return Forbidden()
    if isinstance(exc, pg_errors.UniqueViolation):
        return Conflict("A record with the same identifier already exists.", code="CONFLICT")
    if isinstance(exc, pg_errors.ForeignKeyViolation):
        return ValidationFailed(details=[{"field": "request", "reason": "UNKNOWN_REFERENCE"}])
    if isinstance(exc, pg_errors.CheckViolation):
        return ValidationFailed(details=[{"field": "request", "reason": "INVALID_VALUE"}])
    if isinstance(exc, pg_errors.NoDataFound):
        return NotFound()
    return None


@contextmanager
def domain_errors() -> Iterator[None]:
    """Wrap a database unit of work so known domain failures become API errors."""
    try:
        yield
    except pg_errors.Error as exc:
        mapped = translate(exc)
        if mapped is None:
            logger.error("unmapped database error", extra={"error_type": type(exc).__name__})
            raise
        raise mapped from exc
