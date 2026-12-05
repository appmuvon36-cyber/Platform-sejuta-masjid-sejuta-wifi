"""SQL for the sponsorship domain (DATABASE_SCHEMA_v1.1 §14).

Statements are constants with bound parameters. State transitions, separation
of duties and the funding invariant are enforced by the database triggers in
``20261205001700_sponsorship_ads.sql``; this layer only reads and writes.
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.rows import found


async def insert_application(
    conn: AsyncConnection[Row], applicant: uuid.UUID, values: dict[str, Any]
) -> Row:
    cursor = await conn.execute(
        "insert into sponsor.applications (applicant_profile_id, organization_name,"
        " organization_kind, registration_number, contact_name, contact_email, contact_phone,"
        " program_interest, intended_amount, message)"
        " values (%(applicant)s, %(organization_name)s, %(organization_kind)s,"
        " %(registration_number)s, %(contact_name)s, %(contact_email)s, %(contact_phone)s,"
        " %(program_interest)s, %(intended_amount)s, %(message)s)"
        " returning id, reference_number, organization_name, organization_kind,"
        " registration_number, contact_name, contact_email, contact_phone, program_interest,"
        " intended_amount, currency, message, status, review_note, reviewed_at, sponsor_id,"
        " created_at",
        {"applicant": applicant, **values},
    )
    row = found(await cursor.fetchone())
    return row


async def list_own_applications(conn: AsyncConnection[Row], applicant: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(
        "select id, reference_number, organization_name, organization_kind, registration_number,"
        " contact_name, contact_email, contact_phone, program_interest, intended_amount, currency,"
        " message, status, review_note, reviewed_at, sponsor_id, created_at"
        " from sponsor.applications where applicant_profile_id = %s order by created_at desc",
        (applicant,),
    )
    return list(await cursor.fetchall())


async def list_applications(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        "select id, reference_number, organization_name, organization_kind, registration_number,"
        " contact_name, contact_email, contact_phone, program_interest, intended_amount, currency,"
        " message, status, review_note, reviewed_at, sponsor_id, created_at"
        " from sponsor.applications"
        " where (%(status)s::text is null or status = %(status)s::text)"
        " order by created_at desc, id desc limit 500",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def set_application_status(
    conn: AsyncConnection[Row],
    application_id: uuid.UUID,
    *,
    status: str,
    reviewer: uuid.UUID | None,
    note: str | None,
    applicant: uuid.UUID | None = None,
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.applications"
        "   set status = %(status)s,"
        "       reviewed_by = case when %(status)s = 'rejected'"
        "                          then %(reviewer)s else reviewed_by end,"
        "       reviewed_at = case when %(status)s = 'rejected'"
        "                          then now() else reviewed_at end,"
        "       review_note = coalesce(%(note)s, review_note)"
        " where id = %(id)s"
        "   and (%(applicant)s::uuid is null or applicant_profile_id = %(applicant)s)"
        " returning id",
        {
            "status": status,
            "reviewer": reviewer,
            "note": note,
            "id": application_id,
            "applicant": applicant,
        },
    )
    return await cursor.fetchone()


async def accept_application(
    conn: AsyncConnection[Row], application_id: uuid.UUID, note: str | None
) -> uuid.UUID:
    cursor = await conn.execute(
        "select sponsor.accept_application(%s, %s) as sponsor_id", (application_id, note)
    )
    row = found(await cursor.fetchone())
    sponsor_id: uuid.UUID = row["sponsor_id"]
    return sponsor_id


async def get_application(conn: AsyncConnection[Row], application_id: uuid.UUID) -> Row | None:
    cursor = await conn.execute(
        "select id, reference_number, organization_name, organization_kind, registration_number,"
        " contact_name, contact_email, contact_phone, program_interest, intended_amount, currency,"
        " message, status, review_note, reviewed_at, sponsor_id, created_at"
        " from sponsor.applications where id = %s",
        (application_id,),
    )
    return await cursor.fetchone()


async def list_sponsors(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        "select s.id, s.organization_id, s.display_name, s.organization_kind, s.contact_email,"
        " s.contact_phone, s.verification_status, s.risk_status, s.status_reason, s.verified_at,"
        " s.public_acknowledgement, s.public_name, s.created_by, s.created_at,"
        " (select count(*) from sponsor.sponsorships sp where sp.sponsor_id = s.id)::int"
        "   as agreement_count,"
        " (select count(*) from sponsor.sponsorships sp where sp.sponsor_id = s.id"
        "   and sp.status = 'active')::int as active_agreement_count"
        " from sponsor.sponsors s"
        " where (%(status)s::text is null or s.verification_status = %(status)s::text)"
        " order by s.created_at desc limit 500",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def get_sponsor(conn: AsyncConnection[Row], sponsor_id: uuid.UUID) -> Row | None:
    cursor = await conn.execute(
        "select s.id, s.organization_id, s.display_name, s.organization_kind, s.contact_email,"
        " s.contact_phone, s.verification_status, s.risk_status, s.status_reason, s.verified_at,"
        " s.public_acknowledgement, s.public_name, s.created_by, s.created_at,"
        " (select count(*) from sponsor.sponsorships sp where sp.sponsor_id = s.id)::int"
        "   as agreement_count,"
        " (select count(*) from sponsor.sponsorships sp where sp.sponsor_id = s.id"
        "   and sp.status = 'active')::int as active_agreement_count"
        " from sponsor.sponsors s where s.id = %s",
        (sponsor_id,),
    )
    return await cursor.fetchone()


async def get_sponsor_by_organization(
    conn: AsyncConnection[Row], organization_id: uuid.UUID
) -> Row | None:
    cursor = await conn.execute(
        "select id, display_name, organization_kind, contact_email, contact_phone,"
        " verification_status, public_acknowledgement, public_name"
        " from sponsor.sponsors where organization_id = %s",
        (organization_id,),
    )
    return await cursor.fetchone()


async def update_sponsor_verification(
    conn: AsyncConnection[Row],
    sponsor_id: uuid.UUID,
    *,
    decision: str,
    risk_status: str,
    reason: str | None,
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.sponsors set verification_status = %s, risk_status = %s, status_reason = %s"
        " where id = %s returning id",
        (decision, risk_status, reason, sponsor_id),
    )
    return await cursor.fetchone()


async def update_own_sponsor(
    conn: AsyncConnection[Row], sponsor_id: uuid.UUID, values: dict[str, Any]
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.sponsors set contact_email = %(contact_email)s,"
        " contact_phone = %(contact_phone)s, public_acknowledgement = %(public_acknowledgement)s,"
        " public_name = %(public_name)s where id = %(id)s returning id",
        {"id": sponsor_id, **values},
    )
    return await cursor.fetchone()


async def list_public_sponsors(conn: AsyncConnection[Row]) -> list[Row]:
    cursor = await conn.execute(
        "select id, public_name, organization_kind, verified_at from analytics.v_public_sponsors"
        " order by verified_at desc limit 200"
    )
    return list(await cursor.fetchall())


async def list_agreements(
    conn: AsyncConnection[Row], *, status: str | None, sponsor_id: uuid.UUID | None
) -> list[Row]:
    cursor = await conn.execute(
        "select sp.id, sp.sponsor_id, s.display_name as sponsor_name, sp.program_type, sp.title,"
        " sp.agreement_number, sp.committed_amount, sp.funded_amount,"
        " coalesce(al.allocated, 0) as allocated_amount,"
        " sp.funded_amount - coalesce(al.allocated, 0) as available_amount,"
        " sponsor.payment_status(sp.committed_amount, sp.funded_amount) as payment_status,"
        " sp.currency, sp.start_date, sp.end_date, sp.restrictions,"
        " sp.agreement_document_reference, sp.region_id, sp.status, sp.activated_at, sp.closed_at,"
        " sp.close_reason, sp.created_by, sp.created_at"
        " from sponsor.sponsorships sp"
        " join sponsor.sponsors s on s.id = sp.sponsor_id"
        " left join lateral (select sum(a.allocated_amount) as allocated from sponsor.allocations a"
        "   where a.sponsorship_id = sp.id and a.status = 'approved') al on true"
        " where (%(status)s::text is null or sp.status = %(status)s::text)"
        "   and (%(sponsor)s::uuid is null or sp.sponsor_id = %(sponsor)s::uuid)"
        " order by sp.created_at desc limit 500",
        {"status": status, "sponsor": sponsor_id},
    )
    return list(await cursor.fetchall())


async def get_agreement(conn: AsyncConnection[Row], agreement_id: uuid.UUID) -> Row | None:
    cursor = await conn.execute(
        "select sp.id, sp.sponsor_id, s.display_name as sponsor_name, sp.program_type, sp.title,"
        " sp.agreement_number, sp.committed_amount, sp.funded_amount,"
        " coalesce(al.allocated, 0) as allocated_amount,"
        " sp.funded_amount - coalesce(al.allocated, 0) as available_amount,"
        " sponsor.payment_status(sp.committed_amount, sp.funded_amount) as payment_status,"
        " sp.currency, sp.start_date, sp.end_date, sp.restrictions,"
        " sp.agreement_document_reference, sp.region_id, sp.status, sp.activated_at, sp.closed_at,"
        " sp.close_reason, sp.created_by, sp.created_at"
        " from sponsor.sponsorships sp"
        " join sponsor.sponsors s on s.id = sp.sponsor_id"
        " left join lateral (select sum(a.allocated_amount) as allocated from sponsor.allocations a"
        "   where a.sponsorship_id = sp.id and a.status = 'approved') al on true"
        " where sp.id = %s",
        (agreement_id,),
    )
    return await cursor.fetchone()


async def insert_agreement(conn: AsyncConnection[Row], values: dict[str, Any]) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into sponsor.sponsorships (sponsor_id, program_type, title, agreement_number,"
        " committed_amount, currency, start_date, end_date, restrictions,"
        " agreement_document_reference, region_id)"
        " values (%(sponsor_id)s, %(program_type)s, %(title)s, %(agreement_number)s,"
        " %(committed_amount)s, %(currency)s, %(start_date)s, %(end_date)s, %(restrictions)s,"
        " %(agreement_document_reference)s, %(region_id)s) returning id",
        values,
    )
    row = found(await cursor.fetchone())
    agreement_id: uuid.UUID = row["id"]
    return agreement_id


async def update_agreement(
    conn: AsyncConnection[Row], agreement_id: uuid.UUID, values: dict[str, Any]
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.sponsorships set program_type = %(program_type)s, title = %(title)s,"
        " agreement_number = %(agreement_number)s, committed_amount = %(committed_amount)s,"
        " start_date = %(start_date)s, end_date = %(end_date)s, restrictions = %(restrictions)s,"
        " agreement_document_reference = %(agreement_document_reference)s,"
        " region_id = %(region_id)s where id = %(id)s returning id",
        {"id": agreement_id, **values},
    )
    return await cursor.fetchone()


async def set_agreement_status(
    conn: AsyncConnection[Row], agreement_id: uuid.UUID, status: str, reason: str | None
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.sponsorships set status = %s, close_reason = coalesce(%s, close_reason)"
        " where id = %s returning id",
        (status, reason, agreement_id),
    )
    return await cursor.fetchone()


async def list_allocations(
    conn: AsyncConnection[Row], *, agreement_id: uuid.UUID | None, status: str | None
) -> list[Row]:
    cursor = await conn.execute(
        "select a.id, a.sponsorship_id, sp.agreement_number, a.campaign_id, a.service_id,"
        " c.title as campaign_title, m.name as mosque_name, a.allocated_amount, a.currency,"
        " a.purpose, a.note, a.status, a.allocated_by, a.approved_at, a.decision_note,"
        " a.created_at"
        " from sponsor.allocations a"
        " join sponsor.sponsorships sp on sp.id = a.sponsorship_id"
        " left join service.mosque_wifi_services s on s.id = a.service_id"
        " left join campaign.campaigns c on c.id = coalesce(a.campaign_id, s.campaign_id)"
        " left join mosque.mosques m on m.id = c.mosque_id"
        " where (%(agreement)s::uuid is null or a.sponsorship_id = %(agreement)s::uuid)"
        "   and (%(status)s::text is null or a.status = %(status)s::text)"
        " order by a.created_at desc limit 500",
        {"agreement": agreement_id, "status": status},
    )
    return list(await cursor.fetchall())


async def insert_allocation(
    conn: AsyncConnection[Row], agreement_id: uuid.UUID, actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into sponsor.allocations (sponsorship_id, campaign_id, service_id,"
        " allocated_amount, currency, purpose, note, allocated_by)"
        " select %(agreement)s, %(campaign_id)s, %(service_id)s, %(allocated_amount)s,"
        "  sp.currency, %(purpose)s, %(note)s, %(actor)s"
        " from sponsor.sponsorships sp where sp.id = %(agreement)s returning id",
        {"agreement": agreement_id, "actor": actor, **values},
    )
    row = await cursor.fetchone()
    if row is None:
        raise LookupError("agreement")
    allocation_id: uuid.UUID = row["id"]
    return allocation_id


async def set_allocation_status(
    conn: AsyncConnection[Row], allocation_id: uuid.UUID, status: str, note: str | None
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.allocations set status = %s, decision_note = coalesce(%s, decision_note)"
        " where id = %s returning id, sponsorship_id",
        (status, note, allocation_id),
    )
    return await cursor.fetchone()


async def list_impact_reports(
    conn: AsyncConnection[Row], *, agreement_id: uuid.UUID | None, published_only: bool
) -> list[Row]:
    cursor = await conn.execute(
        "select r.id, r.sponsorship_id, sp.agreement_number, r.period_start, r.period_end,"
        " r.title, r.narrative, r.metrics, r.status, r.published_at, r.created_at"
        " from sponsor.impact_reports r join sponsor.sponsorships sp on sp.id = r.sponsorship_id"
        " where (%(agreement)s::uuid is null or r.sponsorship_id = %(agreement)s::uuid)"
        "   and (not %(published)s or r.status = 'published')"
        " order by r.period_end desc, r.created_at desc limit 200",
        {"agreement": agreement_id, "published": published_only},
    )
    return list(await cursor.fetchall())


async def insert_impact_report(
    conn: AsyncConnection[Row],
    agreement_id: uuid.UUID,
    *,
    period_start: date,
    period_end: date,
    title: str,
    narrative: str | None,
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into sponsor.impact_reports (sponsorship_id, period_start, period_end, title,"
        " narrative, metrics) values (%s, %s, %s, %s, %s, '{}'::jsonb) returning id",
        (agreement_id, period_start, period_end, title, narrative),
    )
    row = found(await cursor.fetchone())
    report_id: uuid.UUID = row["id"]
    return report_id


async def set_impact_report_status(
    conn: AsyncConnection[Row], report_id: uuid.UUID, status: str
) -> Row | None:
    cursor = await conn.execute(
        "update sponsor.impact_reports set status = %s where id = %s returning id",
        (status, report_id),
    )
    return await cursor.fetchone()


async def own_allocations(conn: AsyncConnection[Row], agreement_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(
        "select id, campaign_title, mosque_name, service_status, allocated_amount, currency,"
        " purpose, status, approved_at from sponsor.own_allocation_details(%s)",
        (agreement_id,),
    )
    return list(await cursor.fetchall())


async def own_reach(conn: AsyncConnection[Row], sponsor_id: uuid.UUID) -> Row:
    """Lifetime reach across the sponsor's agreements, from real allocation data."""
    cursor = await conn.execute(
        "select coalesce(sum((m.metrics->>'mosques_reached')::int), 0)::int as mosques_reached,"
        "       coalesce(sum((m.metrics->>'services_active')::int), 0)::int as services_active"
        " from sponsor.sponsorships sp"
        " cross join lateral (select sponsor.compute_impact_metrics(sp.id, sp.start_date,"
        "   greatest(sp.end_date, current_date)) as metrics) m"
        " where sp.sponsor_id = %s and sp.status <> 'draft'",
        (sponsor_id,),
    )
    row = found(await cursor.fetchone())
    return row


async def opportunities(conn: AsyncConnection[Row]) -> list[Row]:
    cursor = await conn.execute(
        "select c.id as campaign_id, c.title as campaign_title, c.status as campaign_status,"
        " m.name as mosque_name, r.name as region_name, c.target_interest_count,"
        " c.public_progress_count as valid_interest_count,"
        " coalesce((select sum(a.allocated_amount) from sponsor.allocations a"
        "   left join service.mosque_wifi_services s2 on s2.id = a.service_id"
        "   where a.status = 'approved' and (a.campaign_id = c.id or s2.campaign_id = c.id)), 0)"
        "   as approved_allocation_amount,"
        " s.id as service_id, s.service_status"
        " from campaign.campaigns c"
        " join mosque.mosques m on m.id = c.mosque_id"
        " left join app.regions r on r.id = m.region_id"
        " left join service.mosque_wifi_services s on s.campaign_id = c.id"
        " where c.status in ('published', 'target_reached', 'isp_validation',"
        "                    'customer_confirmation', 'installation', 'activation_pending',"
        "                    'renewal_review')"
        "    or s.service_status in ('pending_funding', 'renewal_due')"
        " order by c.target_reached_at nulls last, c.created_at limit 200"
    )
    return list(await cursor.fetchall())
