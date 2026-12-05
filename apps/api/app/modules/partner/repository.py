"""Parameterized PostgreSQL queries for the ISP partner registry."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.errors import Conflict, Forbidden, NotFound


async def list_applications(
    conn: AsyncConnection[Row], *, status: str | None, limit: int
) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.partner_code,
               p.license_reference, p.primary_contact, p.support_contact, p.risk_tier,
               p.submitted_at, p.approval_at, p.created_at, p.updated_at
          from partner.isp_partners p
          join app.organizations o on o.id = p.organization_id
         where (
           (%(status)s::text is null and p.application_status in
             ('submitted', 'under_review', 'changes_required'))
           or p.application_status = %(status)s
         )
         order by p.submitted_at desc nulls last, p.created_at desc, p.id
         limit %(limit)s
        """,
        {"status": status, "limit": limit},
    )
    return list(await cursor.fetchall())


async def list_partners(
    conn: AsyncConnection[Row], *, query: str | None, limit: int
) -> list[dict[str, Any]]:
    pattern = None
    if query:
        escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
    cursor = await conn.execute(
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.partner_code,
               p.license_reference, p.primary_contact, p.support_contact, p.risk_tier,
               p.submitted_at, p.approval_at, p.created_at, p.updated_at
          from partner.isp_partners p
          join app.organizations o on o.id = p.organization_id
         where p.application_status in ('approved', 'suspended', 'terminated')
           and (%(pattern)s::text is null or p.partner_code ilike %(pattern)s
                or o.display_name ilike %(pattern)s)
         order by o.display_name, p.id
         limit %(limit)s
        """,
        {"pattern": pattern, "limit": limit},
    )
    return list(await cursor.fetchall())


async def get_partner(conn: AsyncConnection[Row], partner_id: UUID) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.partner_code,
               p.license_reference, p.primary_contact, p.support_contact, p.risk_tier,
               p.submitted_at, p.approval_at, p.created_at, p.updated_at
          from partner.isp_partners p
          join app.organizations o on o.id = p.organization_id
         where p.id = %s
        """,
        (partner_id,),
    )
    return await cursor.fetchone()


async def lock_partner_for_decision(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select id, organization_id, application_status, operational_status, created_by
          from partner.isp_partners
         where id = %s
         for update
        """,
        (partner_id,),
    )
    return await cursor.fetchone()


async def document_review_summary(conn: AsyncConnection[Row], partner_id: UUID) -> dict[str, Any]:
    cursor = await conn.execute(
        """
        with latest_documents as (
            select distinct on (document_type)
                   document_type, scan_status, review_status, valid_until
              from partner.isp_partner_documents
             where isp_partner_id = %s
             order by document_type, created_at desc, id desc
        )
        select count(*)::integer as total,
               count(*) filter (
                 where review_status = 'approved' and scan_status = 'clean'
               )::integer as approved,
               count(*) filter (
                 where review_status <> 'approved' or scan_status <> 'clean'
               )::integer as unresolved,
               count(*) filter (
                 where document_type in (
                     'deed_of_establishment', 'business_license', 'telecom_license'
                 )
                   and review_status = 'approved'
                   and scan_status = 'clean'
                   and (valid_until is null or valid_until >= current_date)
               )::integer as required_approved
          from latest_documents
        """,
        (partner_id,),
    )
    row = await cursor.fetchone()
    if row is None:
        raise RuntimeError('ISP_DOCUMENT_REVIEW_SUMMARY_MISSING')
    return dict(row)


async def set_partner_decision(
    conn: AsyncConnection[Row],
    *,
    partner_id: UUID,
    status: str,
    reason_code: str,
    reason: str | None,
    partner_code: str | None,
) -> dict[str, Any]:
    await conn.execute(
        "select set_config('app.reason_code', %s, true)",
        (reason_code,),
    )
    cursor = await conn.execute(
        """
        update partner.isp_partners
           set application_status = %s,
               status_reason_code = %s,
               review_note = %s,
               partner_code = coalesce(partner_code, %s)
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (status, reason_code, reason, partner_code, partner_id),
    )
    row = await cursor.fetchone()
    if row is None:
        raise NotFound()
    return row


async def get_partner_scope(conn: AsyncConnection[Row], partner_id: UUID) -> dict[str, Any] | None:
    cursor = await conn.execute(
        "select id, organization_id, application_status from partner.isp_partners where id = %s",
        (partner_id,),
    )
    return await cursor.fetchone()


async def insert_partner_document(
    conn: AsyncConnection[Row],
    *,
    partner_id: UUID,
    document_type: str,
    bucket: str,
    path: str,
    filename: str,
    mime_type: str,
    size: int,
    checksum: str,
    actor_id: UUID,
) -> dict[str, Any]:
    cursor = await conn.execute(
        """
        insert into partner.isp_partner_documents
            (isp_partner_id, document_type, storage_bucket, storage_object_path,
             original_filename, mime_type, file_size_bytes, checksum_sha256, uploaded_by)
        values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        returning id, document_type, original_filename, mime_type, file_size_bytes,
                  scan_status, review_status, review_note, reviewed_at, valid_until, created_at
        """,
        (partner_id, document_type, bucket, path, filename, mime_type, size, checksum, actor_id),
    )
    row = await cursor.fetchone()
    if row is None:
        raise RuntimeError('ISP_DOCUMENT_INSERT_RETURNED_NO_ROW')
    await conn.execute(
        "select integration.enqueue(%s, %s, %s, jsonb_build_object('document_id', %s))",
        ("isp_partner_document", row["id"], "isp.document.scan_requested", str(row["id"])),
    )
    return row


async def list_partner_documents(
    conn: AsyncConnection[Row], partner_id: UUID
) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        """
        select id, document_type, original_filename, mime_type, file_size_bytes,
               scan_status, review_status, review_note, reviewed_at, valid_until, created_at
          from partner.isp_partner_documents
         where isp_partner_id = %s
         order by created_at desc, id desc
         limit 200
        """,
        (partner_id,),
    )
    return list(await cursor.fetchall())


async def lock_partner_document(
    conn: AsyncConnection[Row], partner_id: UUID, document_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select id, uploaded_by, scan_status, review_status
          from partner.isp_partner_documents
         where id = %s and isp_partner_id = %s
         for update
        """,
        (document_id, partner_id),
    )
    return await cursor.fetchone()


async def review_partner_document(
    conn: AsyncConnection[Row],
    *,
    document_id: UUID,
    decision: str,
    reason: str,
    actor_id: UUID,
) -> dict[str, Any]:
    await conn.execute("select set_config('app.reason_code', %s, true)", (decision.upper(),))
    cursor = await conn.execute(
        """
        update partner.isp_partner_documents
           set review_status = %s, review_note = %s, reviewed_by = %s, reviewed_at = now()
         where id = %s
         returning id, document_type, original_filename, mime_type, file_size_bytes,
                   scan_status, review_status, review_note, reviewed_at, valid_until, created_at
        """,
        (decision, reason, actor_id, document_id),
    )
    row = await cursor.fetchone()
    if row is None:
        raise NotFound()
    return row


async def create_application(
    conn: AsyncConnection[Row],
    *,
    actor_id: UUID,
    legal_name: str,
    display_name: str,
    registration_number: str,
    license_reference: str,
    primary_contact: str,
    support_contact: str | None,
) -> dict[str, Any]:
    cursor = await conn.execute(
        "select app.register_organization(%s, %s, %s, %s) as organization_id",
        ("isp", legal_name, display_name, registration_number),
    )
    organization = await cursor.fetchone()
    if organization is None:

        raise Conflict(
            "The ISP organization could not be registered.",
            code="ORGANIZATION_REGISTRATION_FAILED",
        )
    organization_id = organization["organization_id"]
    cursor = await conn.execute(
        """
        insert into partner.isp_partners (
            organization_id, license_reference, primary_contact, support_contact,
            created_by, updated_by
        )
        values (%s, %s, %s, %s, %s, %s)
        returning id, organization_id, application_status, operational_status,
                  created_at, updated_at
        """,
        (organization_id, license_reference, primary_contact, support_contact, actor_id, actor_id),
    )
    partner = await cursor.fetchone()
    if partner is None:

        raise Conflict(
            "The ISP application could not be created.",
            code="ISP_APPLICATION_CREATE_FAILED",
        )
    cursor = await conn.execute(
        "select display_name from app.organizations where id = %s",
        (organization_id,),
    )
    org = await cursor.fetchone()
    if org is None:
        raise RuntimeError('ISP_APPLICATION_ORGANIZATION_MISSING')
    return {**partner, "organization_name": org["display_name"]}


async def list_own_applications(conn: AsyncConnection[Row], actor_id: UUID) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.created_at, p.updated_at
          from app.organization_members m
          join app.roles r on r.id = m.role_id
          join app.organizations o on o.id = m.organization_id
          join partner.isp_partners p on p.organization_id = o.id
         where m.profile_id = %s and m.status = 'active'
           and r.key in ('isp_applicant', 'isp_admin')
         order by p.created_at desc, p.id
         limit 20
        """,
        (actor_id,),
    )
    return list(await cursor.fetchall())


async def submit_application_for_review(
    conn: AsyncConnection[Row], *, partner_id: UUID, actor_id: UUID
) -> dict[str, Any]:
    cursor = await conn.execute(
        """
        select id, application_status, created_by
          from partner.isp_partners
         where id = %s
         for update
        """,
        (partner_id,),
    )
    partner = await cursor.fetchone()
    if partner is None:

        raise NotFound()
    if partner["created_by"] != actor_id:

        raise Forbidden()
    if partner["application_status"] not in ("draft", "changes_required"):

        raise Conflict(
            "Only draft or changes-required applications can be submitted.",
            code="INVALID_STATE_TRANSITION",
        )
    cursor = await conn.execute(
        """
        select count(distinct document_type)::integer as required_count
          from partner.isp_partner_documents
         where isp_partner_id = %s
           and document_type in ('deed_of_establishment', 'business_license', 'telecom_license')
           and scan_status = 'clean' and review_status = 'pending'
        """,
        (partner_id,),
    )
    documents = await cursor.fetchone()
    if documents is None:
        raise RuntimeError('ISP_APPLICATION_DOCUMENT_COUNT_MISSING')
    if documents["required_count"] < 3:

        raise Conflict(
            "Upload the deed, business license and telecom license before submission.",
            code="PARTNER_DOCUMENTS_INCOMPLETE",
        )
    await conn.execute("select set_config('app.reason_code', 'APPLICATION_SUBMITTED', true)")
    cursor = await conn.execute(
        """
        update partner.isp_partners
           set application_status = 'submitted'
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (partner_id,),
    )
    row = await cursor.fetchone()
    if row is None:
        raise NotFound()
    return row


async def start_application_review(
    conn: AsyncConnection[Row], *, partner_id: UUID
) -> dict[str, Any]:
    cursor = await conn.execute(
        "select application_status from partner.isp_partners where id = %s for update",
        (partner_id,),
    )
    row = await cursor.fetchone()
    if row is None:

        raise NotFound()
    if row["application_status"] != "submitted":

        raise Conflict(
            "Only submitted applications can enter review.",
            code="INVALID_STATE_TRANSITION",
        )
    await conn.execute("select set_config('app.reason_code', 'REVIEW_STARTED', true)")
    cursor = await conn.execute(
        """
        update partner.isp_partners
           set application_status = 'under_review'
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (partner_id,),
    )
    updated = await cursor.fetchone()
    if updated is None:
        raise NotFound()
    return updated


async def get_partner_document_storage(
    conn: AsyncConnection[Row], partner_id: UUID, document_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select storage_bucket, storage_object_path, scan_status
          from partner.isp_partner_documents
         where isp_partner_id = %s and id = %s
           and scan_status = 'clean' and storage_bucket = 'isp-documents'
        """,
        (partner_id, document_id),
    )
    return await cursor.fetchone()


async def list_provider_candidates(
    conn: AsyncConnection[Row], campaign_id: UUID
) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        """
        with campaign_context as (
            select c.id, c.status, c.mosque_id
              from campaign.campaigns c
             where c.id = %s
        ),
        campaign_scope as (
            select a.province_code, a.city_code, a.district_code, a.village_code
              from campaign.campaign_eligibility_areas a
              join campaign_context c on c.id = a.campaign_id
            union all
            select a.province_code, a.city_code, a.district_code, a.village_code
              from campaign_context c
              join mosque.mosques m on m.id = c.mosque_id
              join app.addresses a on a.id = m.address_id
             where not exists (
                 select 1 from campaign.campaign_eligibility_areas ea where ea.campaign_id = c.id
             )
        )
        select distinct
               p.id as partner_id,
               p.partner_code,
               o.display_name as organization_name,
               context.status as campaign_status,
               z.id as coverage_zone_id,
               z.source as coverage_source,
               z.capacity_notes,
               pkg.id as package_id,
               pkg.package_code,
               pkg.name as package_name,
               pkg.download_speed_mbps,
               pkg.upload_speed_mbps,
               pkg.monthly_price,
               pkg.installation_fee,
               pkg.currency,
               contract.id as contract_id,
               (contract.sla_reference is not null) as sla_reference_available,
               contract.minimum_uptime_percentage,
               contract.max_response_time_p95_minutes,
               contract.max_restoration_time_p95_minutes,
               contract.minimum_jobs_within_sla_percentage,
               capacity.id as capacity_record_id,
               capacity.max_concurrent_installations,
               capacity.average_installation_lead_days,
               coalesce(active_jobs.count, 0)::integer as active_installation_jobs,
               (capacity.evidence_document_id is not null) as capacity_evidence_available,
               sla.id as sla_metric_id,
               sla.uptime_percentage,
               sla.response_time_p95_minutes,
               sla.restoration_time_p95_minutes,
               case when sla.jobs_total > 0
                    then (sla.jobs_within_sla::numeric * 100 / sla.jobs_total)
                    else null end as jobs_within_sla_percentage,
               (sla.evidence_document_id is not null) as sla_evidence_available,
               coi.status as conflict_disclosure_status,
               coi.valid_until as conflict_disclosure_valid_until
          from campaign_context context
          join campaign_scope area on true
          join partner.isp_coverage_zones z
            on z.province_code = area.province_code
           and (z.city_code is null or z.city_code = area.city_code)
           and (z.district_code is null or z.district_code = area.district_code)
           and (z.village_code is null or z.village_code = area.village_code)
           and z.verification_status = 'verified'
           and (z.valid_until is null or z.valid_until >= current_date)
          join partner.isp_partners p
            on p.id = z.isp_partner_id
           and p.application_status = 'approved'
           and p.operational_status = 'active'
          join app.organizations o on o.id = p.organization_id
          left join partner.isp_packages pkg
            on pkg.isp_partner_id = p.id
           and pkg.availability_status = 'available'
           and pkg.verified_by_platform
           and pkg.valid_from <= current_date
           and (pkg.valid_until is null or pkg.valid_until >= current_date)
          left join partner.isp_contracts contract
            on contract.isp_partner_id = p.id
           and contract.status = 'active'
           and contract.start_date <= current_date
           and (contract.end_date is null or contract.end_date >= current_date)
          left join lateral (
            select cap.*
              from partner.isp_capacity_records cap
              join partner.isp_partner_documents evidence
                on evidence.id = cap.evidence_document_id
               and evidence.scan_status = 'clean'
               and evidence.review_status = 'approved'
             where cap.isp_partner_id = p.id
               and cap.coverage_zone_id = z.id
               and cap.status = 'verified'
               and cap.period_start <= current_date
               and cap.period_end >= current_date
             order by cap.verified_at desc, cap.id
             limit 1
          ) capacity on true
          left join lateral (
            select metric.*
              from partner.isp_sla_metrics metric
              join partner.isp_partner_documents evidence
                on evidence.id = metric.evidence_document_id
               and evidence.scan_status = 'clean'
               and evidence.review_status = 'approved'
             where metric.isp_partner_id = p.id
               and metric.contract_id = contract.id
               and metric.status = 'verified'
               and metric.period_end <= current_date
               and metric.valid_until >= current_date
             order by metric.period_end desc, metric.verified_at desc, metric.id
             limit 1
          ) sla on true
          left join lateral (
            select disclosure.status, disclosure.valid_until
              from partner.isp_conflict_disclosures disclosure
             where disclosure.isp_partner_id = p.id
               and disclosure.campaign_id = context.id
             order by disclosure.created_at desc, disclosure.id desc
             limit 1
          ) coi on true
         cross join lateral (
            select dispatch.count_active_mosque_installation_jobs(p.id) as count
          ) active_jobs
         order by pkg.monthly_price nulls last, o.display_name, pkg.id
         limit 200
        """,
        (campaign_id,),
    )
    return list(await cursor.fetchall())


async def get_campaign_allocation_scope(
    conn: AsyncConnection[Row], campaign_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select c.id, c.status, m.region_id
          from campaign.campaigns c
          join mosque.mosques m on m.id = c.mosque_id
         where c.id = %s
        """,
        (campaign_id,),
    )
    return await cursor.fetchone()


async def mark_application_changes_required(
    conn: AsyncConnection[Row],
    *,
    partner_id: UUID,
    reason_code: str,
    reason: str,
) -> None:
    await conn.execute("select set_config('app.reason_code', %s, true)", (reason_code,))
    await conn.execute(
        """
        update partner.isp_partners
           set application_status = 'changes_required',
               status_reason_code = %s,
               review_note = %s
         where id = %s and application_status = 'under_review'
        """,
        (reason_code, reason, partner_id),
    )


_JOB_VIEW = """
select j.id, j.job_type, j.mosque_id, m.name as mosque_name, j.status, j.priority,
       j.scheduled_at, j.due_at, j.access_expires_at, j.completed_at, j.verified_at, j.created_at
  from dispatch.service_jobs j
  join dispatch.isp_assignments a on a.id = j.assignment_id
  join mosque.mosques m on m.id = j.mosque_id
 where j.job_type = 'mosque_installation'
   and j.isp_partner_id in (select partner.actor_operational_partner_ids())
   and dispatch.job_is_open(j.status)
   and j.access_expires_at > now()
   and a.status = 'active'
   and a.access_expires_at > now()
"""


async def list_isp_jobs(conn: AsyncConnection[Row], *, limit: int) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        _JOB_VIEW + " order by j.due_at nulls last, j.priority, j.created_at desc limit %s",
        (limit,),
    )
    return list(await cursor.fetchall())


async def get_isp_job(conn: AsyncConnection[Row], job_id: UUID) -> dict[str, Any] | None:
    cursor = await conn.execute(_JOB_VIEW + " and j.id = %s", (job_id,))
    return await cursor.fetchone()


async def lock_isp_job(conn: AsyncConnection[Row], job_id: UUID) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select j.id, j.status
          from dispatch.service_jobs j
          join dispatch.isp_assignments a on a.id = j.assignment_id
         where j.id = %s
           and j.job_type = 'mosque_installation'
           and j.isp_partner_id in (select partner.actor_operational_partner_ids())
           and dispatch.job_is_open(j.status)
           and j.access_expires_at > now()
           and a.status = 'active'
           and a.access_expires_at > now()
         for update of j
        """,
        (job_id,),
    )
    return await cursor.fetchone()


async def update_isp_job(
    conn: AsyncConnection[Row],
    *,
    job_id: UUID,
    status: str,
    reason_code: str,
    scheduled_at: Any | None = None,
) -> dict[str, Any]:
    await conn.execute("select set_config('app.reason_code', %s, true)", (reason_code,))
    cursor = await conn.execute(
        """
        update dispatch.service_jobs
           set status = %s,
               scheduled_at = coalesce(%s, scheduled_at)
         where id = %s
         returning id, job_type, mosque_id,
                   (
                        select m.name from mosque.mosques m
                         where m.id = dispatch.service_jobs.mosque_id
                    ) as mosque_name,
                   status, priority, scheduled_at, due_at, access_expires_at,
                   completed_at, verified_at, created_at
        """,
        (status, scheduled_at, job_id),
    )
    row = await cursor.fetchone()
    if row is None:

        raise NotFound()
    return row
