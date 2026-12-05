"""Parameterized PostgreSQL queries for the ISP partner registry."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.database import Row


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


async def get_partner(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any] | None:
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


async def document_review_summary(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any]:
    cursor = await conn.execute(
        """
        select count(*)::integer as total,
               count(*) filter (
                 where review_status = 'approved' and scan_status = 'clean'
               )::integer as approved,
               count(*) filter (
                 where review_status <> 'approved' or scan_status <> 'clean'
               )::integer as unresolved,
               count(distinct document_type) filter (
                 where document_type in ('deed_of_establishment', 'business_license', 'telecom_license')
                   and review_status = 'approved'
                   and scan_status = 'clean'
                   and (valid_until is null or valid_until >= current_date)
               )::integer as required_approved
          from partner.isp_partner_documents
         where isp_partner_id = %s
        """,
        (partner_id,),
    )
    row = await cursor.fetchone()
    return dict(row)


async def set_partner_decision(
    conn: AsyncConnection[Row],
    *,
    partner_id: UUID,
    status: str,
    actor_id: UUID,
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
               partner_code = coalesce(partner_code, %s),
               updated_by = %s,
               updated_at = now(),
               version = version + 1
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (status, reason_code, reason, partner_code, actor_id, partner_id),
    )
    return await cursor.fetchone()


async def get_partner_scope(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any] | None:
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
    return await cursor.fetchone()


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
           set review_status = %s, review_note = %s, reviewed_by = %s, reviewed_at = now(),
               updated_at = now()
         where id = %s
         returning id, document_type, original_filename, mime_type, file_size_bytes,
                   scan_status, review_status, review_note, reviewed_at, valid_until, created_at
        """,
        (decision, reason, actor_id, document_id),
    )
    return await cursor.fetchone()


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
        from app.core.errors import Conflict
        raise Conflict("The ISP organization could not be registered.", code="ORGANIZATION_REGISTRATION_FAILED")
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
        from app.core.errors import Conflict
        raise Conflict("The ISP application could not be created.", code="ISP_APPLICATION_CREATE_FAILED")
    cursor = await conn.execute(
        "select display_name from app.organizations where id = %s",
        (organization_id,),
    )
    org = await cursor.fetchone()
    return {**partner, "organization_name": org["display_name"]}


async def list_own_applications(
    conn: AsyncConnection[Row], actor_id: UUID
) -> list[dict[str, Any]]:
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
        from app.core.errors import NotFound
        raise NotFound()
    if partner["created_by"] != actor_id:
        from app.core.errors import Forbidden
        raise Forbidden()
    if partner["application_status"] not in ("draft", "changes_required"):
        from app.core.errors import Conflict
        raise Conflict("Only draft or changes-required applications can be submitted.", code="INVALID_STATE_TRANSITION")
    cursor = await conn.execute(
        """
        select count(distinct document_type)::integer as required_count
          from partner.isp_partner_documents
         where isp_partner_id = %s
           and document_type in ('deed_of_establishment', 'business_license', 'telecom_license')
        """,
        (partner_id,),
    )
    documents = await cursor.fetchone()
    if documents["required_count"] < 3:
        from app.core.errors import Conflict
        raise Conflict("Upload the deed, business license and telecom license before submission.", code="PARTNER_DOCUMENTS_INCOMPLETE")
    await conn.execute("select set_config('app.reason_code', 'APPLICATION_SUBMITTED', true)")
    cursor = await conn.execute(
        """
        update partner.isp_partners
           set application_status = 'submitted', updated_by = %s,
               updated_at = now(), version = version + 1
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (actor_id, partner_id),
    )
    return await cursor.fetchone()


async def start_application_review(
    conn: AsyncConnection[Row], *, partner_id: UUID, actor_id: UUID
) -> dict[str, Any]:
    cursor = await conn.execute(
        "select application_status from partner.isp_partners where id = %s for update",
        (partner_id,),
    )
    row = await cursor.fetchone()
    if row is None:
        from app.core.errors import NotFound
        raise NotFound()
    if row["application_status"] != "submitted":
        from app.core.errors import Conflict
        raise Conflict("Only submitted applications can enter review.", code="INVALID_STATE_TRANSITION")
    await conn.execute("select set_config('app.reason_code', 'REVIEW_STARTED', true)")
    cursor = await conn.execute(
        """
        update partner.isp_partners
           set application_status = 'under_review', updated_by = %s,
               updated_at = now(), version = version + 1
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (actor_id, partner_id),
    )
    return await cursor.fetchone()


async def get_partner_document_storage(
    conn: AsyncConnection[Row], partner_id: UUID, document_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select storage_bucket, storage_object_path
          from partner.isp_partner_documents
         where isp_partner_id = %s and id = %s
        """,
        (partner_id, document_id),
    )
    return await cursor.fetchone()
