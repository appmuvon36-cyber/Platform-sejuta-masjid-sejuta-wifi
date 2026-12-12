"""Public household interest submission, receipt and privacy notice
(API_CONTRACTS §3.1, §5; Roadmap Phase 05).

* Name, phone and address line are encrypted with AES-256-GCM before they
  reach the database; the phone is also HMAC'd for duplicate detection.
* The submission is one call to ``household.submit_interest_with_package``
  (the chosen program package, then ``household.submit_interest``) which validates
  campaign state, notice version and consents, and records
  consent, history, outbox and audit atomically. Households anywhere in
  Indonesia may support any open campaign (no area restriction, 2026-12-09).
* A household gets an opaque reference; only its SHA-256 is stored.
* Product decision (2026-12-05, ADR 0002): no OTP. Phone numbers are digits
  only and not verified; duplicates are blocked per campaign by the keyed
  digest. The house pin is required and encrypted. An interest that passes
  every server check is valid at once and counts toward the target.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Path, Request, status
from psycopg import AsyncConnection
from psycopg.types.json import Jsonb

from app.core import csrf
from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import NotFound, ServiceUnavailable
from app.core.notices import INTEREST_NOTICE_CODE, MANAGER_NOTICE_CODE, NOTICE_LOCALE
from app.core.pii import canonical_phone, new_public_reference, reference_digest
from app.core.rate_limit import (
    INTEREST_SUBMIT_PER_IP,
    INTEREST_SUBMIT_PER_PHONE,
    RECEIPT_LOOKUP_PER_IP,
)
from app.core.rows import found
from app.core.services import Services
from app.modules.household.schemas import (
    PUBLIC_REFERENCE,
    InterestReceipt,
    InterestStatus,
    InterestSubmission,
    NoticeView,
    PrivacyNoticeView,
    ProcessingPurposeView,
    ProgramPackageView,
)
from app.modules.identity.dependencies import ServicesDep

router = APIRouter(tags=["household"])

RECEIPT_MESSAGE = (
    "Minat Anda sudah tercatat. Ini bukan langganan internet dan bukan jaminan pemasangan."
)

_CURRENT_NOTICE = """
select id, notice_code, version, locale, content_snapshot, effective_at
  from privacy.consent_notices
 where notice_code = %s and locale = %s and effective_at <= now() and retired_at is null
 order by effective_at desc
 limit 1
"""
_ACTIVE_PURPOSES = """
select purpose_code, name, description, lawful_basis, required_for_interest
  from privacy.processing_purposes
 where active
 order by required_for_interest desc, purpose_code
"""
_NOTICE_BY_VERSION = """
select id from privacy.consent_notices
 where notice_code = %s and version = %s and locale = %s
   and effective_at <= now() and retired_at is null
"""
_SUBMIT = """
select interest_form_id, status from household.submit_interest_with_package(
  p_campaign_id => %(campaign_id)s,
  p_public_reference_sha256 => %(reference_sha256)s,
  p_deduplication_key => %(dedup)s,
  p_key_version => %(key_version)s::smallint,
  p_name_ciphertext => %(name_ct)s,
  p_phone_ciphertext => %(phone_ct)s,
  p_phone_hmac => %(phone_hmac)s,
  p_preferred_contact_channel => %(channel)s,
  p_province_code => %(province)s,
  p_city_code => %(city)s,
  p_district_code => %(district)s,
  p_village_code => %(village)s,
  p_postal_code => %(postal)s,
  p_address_line_ciphertext => %(address_ct)s,
  p_coordinates_ciphertext => %(pin_ct)s,
  p_location_precision => 'exact',
  p_connectivity_need => %(need)s,
  p_notice_id => %(notice_id)s,
  p_consents => %(consents)s,
  p_capture_channel => %(capture)s,
  p_terms_acknowledged => %(terms)s,
  p_program_package_code => %(package)s
)
"""
_PACKAGES = """
select package_code, name, download_speed_mbps, monthly_price, currency
  from household.program_packages
 where active
 order by sort_order, download_speed_mbps
"""
_RECEIPT = """
select r.status, r.submitted_at, r.campaign_slug, v.title, v.mosque_name
  from household.interest_receipt(%s) r
  left join analytics.v_campaign_progress_public v on v.campaign_slug = r.campaign_slug
"""


def submission_params(
    services: Services,
    campaign_id: uuid.UUID,
    body: InterestSubmission,
    phone: str,
    capture_channel: str,
) -> tuple[str, dict[str, Any]]:
    """Encrypt the submission; build the ``submit_interest_with_package`` parameters."""
    pii = services.pii
    reference = new_public_reference()
    address = body.address
    return reference, {
        "campaign_id": campaign_id,
        "reference_sha256": reference_digest(reference),
        "dedup": pii.digest("interest", f"{campaign_id}:{phone}"),
        "key_version": pii.key_version,
        "name_ct": pii.encrypt(body.household_name, purpose="household_name"),
        "phone_ct": pii.encrypt(body.phone, purpose="phone"),
        "phone_hmac": pii.digest("phone", phone),
        "channel": body.preferred_contact_channel,
        "province": address.province_code,
        "city": address.city_code,
        "district": address.district_code,
        "village": address.village_code,
        "postal": address.postal_code,
        "address_ct": pii.encrypt(address.address_line, purpose="address_line"),
        # The house pin is PII too: stored encrypted, opened only by the platform team.
        "pin_ct": pii.encrypt(f"{address.latitude},{address.longitude}", purpose="coordinates"),
        "need": body.connectivity_need,
        "consents": Jsonb(body.consents),
        "terms": body.campaign_terms_acknowledged,
        "capture": capture_channel,
        "package": body.program_package_code,
    }


async def run_submission(
    conn: AsyncConnection[Row], params: dict[str, Any], notice_version: str
) -> Row:
    """Resolve the notice version and call ``household.submit_interest_with_package``."""
    cursor = await conn.execute(
        _NOTICE_BY_VERSION, (INTEREST_NOTICE_CODE, notice_version, NOTICE_LOCALE)
    )
    notice = await cursor.fetchone()
    if notice is None:
        cursor = await conn.execute(_CURRENT_NOTICE, (INTEREST_NOTICE_CODE, NOTICE_LOCALE))
        if await cursor.fetchone() is None:
            raise ServiceUnavailable(
                "Interest submissions are not open yet.", code="PRIVACY_CONFIGURATION_MISSING"
            )
    cursor = await conn.execute(_SUBMIT, {**params, "notice_id": notice["id"] if notice else None})
    return found(await cursor.fetchone())


@router.get("/privacy/notices/current")
async def current_notice(services: ServicesDep) -> Envelope[PrivacyNoticeView]:
    """The notice and purposes shown on the interest form (published by the privacy officer)."""
    async with services.db.transaction() as conn:
        cursor = await conn.execute(_CURRENT_NOTICE, (INTEREST_NOTICE_CODE, NOTICE_LOCALE))
        notice = await cursor.fetchone()
        cursor = await conn.execute(_ACTIVE_PURPOSES)
        purposes = await cursor.fetchall()
    if notice is None or not any(p["required_for_interest"] for p in purposes):
        raise ServiceUnavailable(
            "Interest submissions are not open yet.", code="PRIVACY_CONFIGURATION_MISSING"
        )
    return envelope(
        PrivacyNoticeView(
            notice_id=notice["id"],
            notice_code=notice["notice_code"],
            version=notice["version"],
            locale=notice["locale"],
            content=notice["content_snapshot"],
            effective_at=notice["effective_at"],
            purposes=[
                ProcessingPurposeView(
                    purpose_code=p["purpose_code"],
                    name=p["name"],
                    description=p["description"],
                    lawful_basis=p["lawful_basis"],
                    required=p["required_for_interest"],
                )
                for p in purposes
            ],
        )
    )


@router.get("/privacy/notices/mosque-manager")
async def mosque_manager_notice(services: ServicesDep) -> Envelope[NoticeView]:
    """The notice shown where a mosque manager enters their phone number (ADR 0013)."""
    async with services.db.transaction() as conn:
        cursor = await conn.execute(_CURRENT_NOTICE, (MANAGER_NOTICE_CODE, NOTICE_LOCALE))
        notice = await cursor.fetchone()
    if notice is None:
        raise ServiceUnavailable(
            "The mosque manager privacy notice is not published yet.",
            code="PRIVACY_CONFIGURATION_MISSING",
        )
    return envelope(
        NoticeView(
            notice_id=notice["id"],
            notice_code=notice["notice_code"],
            version=notice["version"],
            locale=notice["locale"],
            content=notice["content_snapshot"],
            effective_at=notice["effective_at"],
        )
    )


@router.get("/public/program-packages")
async def program_packages(services: ServicesDep) -> Envelope[list[ProgramPackageView]]:
    """Paid internet packages a household can choose on the interest form (ADR 0006)."""
    async with services.db.transaction() as conn:
        cursor = await conn.execute(_PACKAGES)
        rows = await cursor.fetchall()
    return envelope(
        [
            ProgramPackageView(
                code=r["package_code"],
                name=r["name"],
                download_speed_mbps=r["download_speed_mbps"],
                monthly_price=r["monthly_price"],
                currency=r["currency"],
            )
            for r in rows
        ]
    )


@router.post(
    "/public/campaigns/{campaign_id}/household-interests",
    status_code=status.HTTP_201_CREATED,
)
async def submit_interest(
    campaign_id: uuid.UUID,
    body: InterestSubmission,
    request: Request,
    services: ServicesDep,
) -> Envelope[InterestReceipt]:
    csrf.verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    pii = services.pii
    phone = canonical_phone(body.phone)
    phone_hmac = pii.digest("phone", phone)
    await services.limiter.hit(INTEREST_SUBMIT_PER_IP, services.client_ip(request))
    await services.limiter.hit(INTEREST_SUBMIT_PER_PHONE, phone_hmac)

    reference, params = submission_params(services, campaign_id, body, phone, "web")
    with domain_errors():
        async with services.db.transaction() as conn:
            result = await run_submission(conn, params, body.privacy_notice_version)
    return envelope(
        InterestReceipt(
            public_reference=reference,
            status=result["status"],
            message=RECEIPT_MESSAGE,
        )
    )


@router.get("/public/household-interests/{public_reference}")
async def interest_status(
    public_reference: Annotated[str, Path(pattern=PUBLIC_REFERENCE)],
    request: Request,
    services: ServicesDep,
) -> Envelope[InterestStatus]:
    """Status only: no name, phone or address is ever returned."""
    await services.limiter.hit(RECEIPT_LOOKUP_PER_IP, services.client_ip(request))
    async with services.db.transaction() as conn:
        cursor = await conn.execute(_RECEIPT, (reference_digest(public_reference),))
        row = await cursor.fetchone()
    if row is None:
        raise NotFound()
    return envelope(
        InterestStatus(
            status=row["status"],
            submitted_at=row["submitted_at"],
            campaign_slug=row["campaign_slug"],
            campaign_title=row["title"],
            mosque_name=row["mosque_name"],
        )
    )
