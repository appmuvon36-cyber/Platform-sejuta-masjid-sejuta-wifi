"""Household interest master data for the official platform team (ADR 0003,
migration 0022; product decision 2026-12-05).

Households are contacted by the platform team outside the platform; no
household data goes to ISPs or vendors. Every endpoint needs
``household_interest.contact``. Names, phones, address lines and house pins
stay encrypted in the database and are decrypted here only for display; each
response that reveals them writes a ``household.contact.read`` audit event.
Delete is anonymization through ``household.anonymize_household``.
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Annotated, Any

from cryptography.exceptions import InvalidTag
from fastapi import APIRouter, Depends, Query, Request, Response, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, Pagination, envelope
from app.core.errors import Conflict
from app.core.pagination import as_datetime, as_uuid, decode_cursor, next_cursor
from app.core.pii import canonical_phone
from app.core.rows import found
from app.core.services import Services
from app.core.types import CITY_CODE, DISTRICT_CODE, PROVINCE_CODE
from app.modules.audit.service import record_success
from app.modules.household.router import run_submission, submission_params
from app.modules.household.schemas import (
    PHONE_DIGITS,
    AssistedInterestCreate,
    AssistedInterestCreated,
    BulkInterestStatusChange,
    BulkStatusResult,
    HouseholdContactUpdate,
    HouseholdInterestDetail,
    HouseholdInterestRow,
    InterestEventView,
    InterestState,
    InterestStatusChange,
    ReasonCode,
)
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ServicesDep,
    ensure_permission,
    require_permission,
    require_recent_mfa,
)

router = APIRouter(prefix="/admin/household-interests", tags=["household-admin"])

Operator = Annotated[Actor, Depends(require_permission("household_interest.contact"))]

_SELECT = """
select f.id, f.household_id, f.campaign_id, coalesce(c.title, pv.title) as campaign_title,
       coalesce(m.name, pv.mosque_name) as mosque_name,
       f.status, f.capture_channel, f.connectivity_need, f.invalid_reason_code,
       f.submitted_at, f.updated_at,
       pk.name as program_package_name, pk.monthly_price as program_package_monthly_price,
       hc.preferred_contact_channel, hc.name_ciphertext, hc.phone_ciphertext,
       h.anonymized_at is not null as anonymized,
       a.province_code, a.city_code, a.district_code, a.village_code, a.postal_code,
       a.address_line_ciphertext, a.coordinates_ciphertext,
       p.name as province_name, ct.name as city_name, d.name as district_name,
       vl.name as village_name
  from household.interest_forms f
  join household.households h on h.id = f.household_id
  left join household.household_contacts hc on hc.household_id = h.id
  join app.addresses a on a.id = h.address_id
  left join household.program_packages pk on pk.id = f.program_package_id
  left join campaign.campaigns c on c.id = f.campaign_id
  left join mosque.mosques m on m.id = c.mosque_id
  left join analytics.v_campaign_progress_public pv on pv.campaign_id = f.campaign_id
  left join app.provinces p on p.code = a.province_code
  left join app.cities ct on ct.code = a.city_code
  left join app.districts d on d.code = a.district_code
  left join app.villages vl on vl.code = a.village_code
"""

_LIST_FILTERS = """
 where (%(status)s::text is null or f.status = %(status)s)
   and (%(campaign)s::uuid is null or f.campaign_id = %(campaign)s)
   and (%(channel)s::text is null or f.capture_channel = %(channel)s)
   and (%(province)s::text is null or a.province_code = %(province)s)
   and (%(city)s::text is null or a.city_code = %(city)s)
   and (%(district)s::text is null or a.district_code = %(district)s)
   and (%(phone)s::text is null or hc.phone_hmac = %(phone)s)
   and (%(date_from)s::date is null or f.submitted_at >= %(date_from)s::date)
   and (%(date_to)s::date is null or f.submitted_at < %(date_to)s::date + 1)
   and (%(after_at)s::timestamptz is null
        or (f.submitted_at, f.id) < (%(after_at)s::timestamptz, %(after_id)s::uuid))
 order by f.submitted_at desc, f.id desc
 limit %(limit)s
"""

_EVENTS = """
select from_status, to_status, reason_code, occurred_at
  from household.interest_status_events
 where interest_form_id = %s
 order by occurred_at desc
 limit 50
"""

_UPDATE_STATUS = """
update household.interest_forms
   set status = %(to)s,
       invalid_reason_code = case when %(to)s = 'invalid' then %(reason)s
                                  else invalid_reason_code end
 where id = %(id)s and status = any(%(from)s)
returning id
"""

# Platform-team transitions (DB state machine agrees, migration 0021).
_FROM: dict[str, list[str]] = {
    "contacted": ["valid"],
    "invalid": ["submitted", "valid", "contacted"],
    "withdrawn": ["submitted", "valid", "contacted"],
    "converted": ["contacted"],
    "closed": ["valid", "contacted", "converted"],
}


def _open(services: Services, blob: bytes | None, purpose: str) -> str | None:
    """Decrypt a stored value; None when erased or sealed under another key."""
    if blob is None:
        return None
    try:
        return services.pii.decrypt(bytes(blob), purpose=purpose)
    except (InvalidTag, ValueError):
        return None


def _row(services: Services, row: Row) -> dict[str, Any]:
    return {
        **{k: row[k] for k in HouseholdInterestRow.model_fields if k in row},
        "household_name": _open(services, row["name_ciphertext"], "household_name"),
        "phone": _open(services, row["phone_ciphertext"], "phone"),
    }


async def _audit_read(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    interest_ids: list[uuid.UUID],
    view: str,
) -> None:
    if not interest_ids:
        return
    await record_success(
        conn,
        services,
        request,
        actor,
        action="household.contact.read",
        resource_type="interest_form",
        resource_id=interest_ids[0] if len(interest_ids) == 1 else None,
        metadata={"view": view, "interest_ids": [str(i) for i in interest_ids]},
    )


async def _detail(
    conn: AsyncConnection[Row], services: Services, interest_id: uuid.UUID
) -> HouseholdInterestDetail:
    cursor = await conn.execute(_SELECT + " where f.id = %s", (interest_id,))
    row = found(await cursor.fetchone())
    cursor = await conn.execute(_EVENTS, (interest_id,))
    events = [InterestEventView.model_validate(e) for e in await cursor.fetchall()]
    pin = _open(services, row["coordinates_ciphertext"], "coordinates")
    latitude = longitude = None
    if pin and "," in pin:
        lat_text, lng_text = pin.split(",", 1)
        latitude, longitude = float(lat_text), float(lng_text)
    return HouseholdInterestDetail.model_validate(
        {
            **_row(services, row),
            **{
                k: row[k]
                for k in (
                    "province_code",
                    "city_code",
                    "district_code",
                    "village_code",
                    "postal_code",
                    "invalid_reason_code",
                )
            },
            "address_line": _open(services, row["address_line_ciphertext"], "address_line"),
            "latitude": latitude,
            "longitude": longitude,
            "events": events,
        }
    )


@router.get("")
async def list_interests(
    request: Request,
    services: ServicesDep,
    actor: Operator,
    status_filter: Annotated[InterestState | None, Query(alias="status")] = None,
    campaign_id: uuid.UUID | None = None,
    capture_channel: Annotated[str | None, Query(pattern=r"^(web|pwa|assisted)$")] = None,
    province_code: Annotated[str | None, Query(pattern=PROVINCE_CODE)] = None,
    city_code: Annotated[str | None, Query(pattern=CITY_CODE)] = None,
    district_code: Annotated[str | None, Query(pattern=DISTRICT_CODE)] = None,
    phone: Annotated[str | None, Query(pattern=PHONE_DIGITS)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[HouseholdInterestRow]]:
    after_at = after_id = None
    if cursor:
        after_at, after_id = decode_cursor(cursor, (as_datetime, as_uuid))
    params = {
        "status": status_filter,
        "campaign": campaign_id,
        "channel": capture_channel,
        "province": province_code,
        "city": city_code,
        "district": district_code,
        # Phones are only searchable by their keyed digest (exact number).
        "phone": services.pii.digest("phone", canonical_phone(phone)) if phone else None,
        "date_from": date_from,
        "date_to": date_to,
        "after_at": after_at,
        "after_id": after_id,
        "limit": limit + 1,
    }
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(_SELECT + _LIST_FILTERS, params)
        rows = await result.fetchall()
        page = rows[:limit]
        await _audit_read(conn, services, request, actor, [r["id"] for r in page], "list")
    return envelope(
        [HouseholdInterestRow.model_validate(_row(services, r)) for r in page],
        Pagination(
            limit=limit,
            next_cursor=next_cursor([dict(r) for r in rows], limit, ("submitted_at", "id")),
        ),
    )


@router.get("/{interest_id}")
async def get_interest(
    interest_id: uuid.UUID, request: Request, services: ServicesDep, actor: Operator
) -> Envelope[HouseholdInterestDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        detail = await _detail(conn, services, interest_id)
        await _audit_read(conn, services, request, actor, [interest_id], "detail")
    return envelope(detail)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_assisted_interest(
    body: AssistedInterestCreate,
    request: Request,
    services: ServicesDep,
    actor: Operator,
) -> Envelope[AssistedInterestCreated]:
    """The platform team records an interest on a household's behalf (assisted capture).

    Retries are safe without an idempotency record: the per-campaign phone
    digest refuses a second submission with ``DUPLICATE_INTEREST``, and no
    decrypted contact data or receipt reference is ever stored for replay.
    """
    reference, params = submission_params(
        services, body.campaign_id, body, canonical_phone(body.phone), "assisted"
    )
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await run_submission(conn, params, body.privacy_notice_version)
            await record_success(
                conn,
                services,
                request,
                actor,
                action="household.interest.assisted_create",
                resource_type="interest_form",
                resource_id=result["interest_form_id"],
                metadata={"campaign_id": str(body.campaign_id)},
            )
            detail = await _detail(conn, services, result["interest_form_id"])
    return envelope(AssistedInterestCreated(public_reference=reference, interest=detail))


@router.patch("/{interest_id}/contact")
async def update_contact(
    interest_id: uuid.UUID,
    body: HouseholdContactUpdate,
    request: Request,
    services: ServicesDep,
    actor: Operator,
) -> Envelope[HouseholdInterestDetail]:
    pii = services.pii
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            cursor = await conn.execute(
                "select f.household_id, h.address_id, h.anonymized_at"
                " from household.interest_forms f"
                " join household.households h on h.id = f.household_id where f.id = %s",
                (interest_id,),
            )
            target = found(await cursor.fetchone())
            if target["anonymized_at"] is not None:
                raise Conflict(
                    "This household was anonymized and can no longer be edited.",
                    code="INVALID_STATE_TRANSITION",
                )
            if body.household_name or body.phone or body.preferred_contact_channel:
                await conn.execute(
                    "update household.household_contacts"
                    " set name_ciphertext = coalesce(%(name)s, name_ciphertext),"
                    "     phone_ciphertext = coalesce(%(phone)s, phone_ciphertext),"
                    "     phone_hmac = coalesce(%(hmac)s, phone_hmac),"
                    "     preferred_contact_channel = coalesce(%(channel)s,"
                    "                                          preferred_contact_channel),"
                    "     key_version = %(version)s"
                    " where household_id = %(household)s",
                    {
                        "name": pii.encrypt(body.household_name, purpose="household_name")
                        if body.household_name
                        else None,
                        "phone": pii.encrypt(body.phone, purpose="phone") if body.phone else None,
                        "hmac": pii.digest("phone", canonical_phone(body.phone))
                        if body.phone
                        else None,
                        "channel": body.preferred_contact_channel,
                        "version": pii.key_version,
                        "household": target["household_id"],
                    },
                )
            if body.address:
                address = body.address
                await conn.execute(
                    "update app.addresses set province_code = %(province)s,"
                    " city_code = %(city)s, district_code = %(district)s,"
                    " village_code = %(village)s, postal_code = %(postal)s,"
                    " address_line_ciphertext = %(line)s, coordinates_ciphertext = %(pin)s,"
                    " key_version = %(version)s, location_precision = 'exact'"
                    " where id = %(id)s",
                    {
                        "province": address.province_code,
                        "city": address.city_code,
                        "district": address.district_code,
                        "village": address.village_code,
                        "postal": address.postal_code,
                        "line": pii.encrypt(address.address_line, purpose="address_line"),
                        "pin": pii.encrypt(
                            f"{address.latitude},{address.longitude}", purpose="coordinates"
                        ),
                        "version": pii.key_version,
                        "id": target["address_id"],
                    },
                )
            await record_success(
                conn,
                services,
                request,
                actor,
                action="household.contact.update",
                resource_type="household",
                resource_id=target["household_id"],
                metadata={
                    "interest_id": str(interest_id),
                    "fields": sorted(k for k, v in body.model_dump().items() if v is not None),
                },
            )
            detail = await _detail(conn, services, interest_id)
    return envelope(detail)


async def _change_status(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    interest_id: uuid.UUID,
    body: InterestStatusChange,
) -> bool:
    cursor = await conn.execute(
        "select f.status, campaign.region_of(f.campaign_id) as region_id"
        " from household.interest_forms f where f.id = %s",
        (interest_id,),
    )
    current = found(await cursor.fetchone())
    permission = "privacy.request.resolve" if body.to_status == "withdrawn" else None
    if permission is None or not actor.has_permission(permission):
        await ensure_permission(
            services, request, actor, "household_interest.verify", region_id=current["region_id"]
        )
    await conn.execute("select set_config('app.reason_code', %s, true)", (body.reason_code or "",))
    cursor = await conn.execute(
        _UPDATE_STATUS,
        {
            "to": body.to_status,
            "reason": body.reason_code,
            "id": interest_id,
            "from": _FROM[body.to_status],
        },
    )
    if await cursor.fetchone() is None:
        return False
    await record_success(
        conn,
        services,
        request,
        actor,
        action=f"household.interest.{body.to_status}",
        resource_type="interest_form",
        resource_id=interest_id,
        metadata={"from": current["status"], "reason_code": body.reason_code},
    )
    return True


@router.post("/{interest_id}/status")
async def change_status(
    interest_id: uuid.UUID,
    body: InterestStatusChange,
    request: Request,
    services: ServicesDep,
    actor: Operator,
) -> Envelope[HouseholdInterestDetail]:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            if not await _change_status(conn, services, request, actor, interest_id, body):
                raise Conflict(
                    "This action is not allowed in the current state.",
                    code="INVALID_STATE_TRANSITION",
                )
            detail = await _detail(conn, services, interest_id)
    return envelope(detail)


@router.post("/bulk-status")
async def bulk_change_status(
    body: BulkInterestStatusChange,
    request: Request,
    services: ServicesDep,
    actor: Operator,
) -> Envelope[BulkStatusResult]:
    """Apply one transition to the selected interests; those not in an allowed state are skipped."""
    change = InterestStatusChange(to_status=body.to_status, reason_code=body.reason_code)
    updated: list[uuid.UUID] = []
    skipped: list[uuid.UUID] = []
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            for interest_id in dict.fromkeys(body.interest_ids):
                ok = await _change_status(conn, services, request, actor, interest_id, change)
                (updated if ok else skipped).append(interest_id)
    return envelope(BulkStatusResult(updated=updated, skipped=skipped))


@router.delete("/{interest_id}/household", status_code=status.HTTP_204_NO_CONTENT)
async def anonymize_household(
    interest_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: Operator,
    reason_code: Annotated[ReasonCode, Query()] = "OPERATOR_DELETE",
) -> Response:
    """Delete = irreversible anonymization of the household behind this interest."""
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            cursor = await conn.execute(
                "select household_id from household.interest_forms where id = %s", (interest_id,)
            )
            household_id = found(await cursor.fetchone())["household_id"]
            await conn.execute(
                "select household.anonymize_household(%s, %s)", (household_id, reason_code)
            )
            await record_success(
                conn,
                services,
                request,
                actor,
                action="household.interest.delete",
                resource_type="household",
                resource_id=household_id,
                metadata={"interest_id": str(interest_id), "reason_code": reason_code},
            )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
