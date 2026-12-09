"""Mosque verification documents (SYSTEM_ARCHITECTURE: POST /mosques/{id}/documents).

Metadata lives in ``mosque.mosque_documents``; bytes go to the private
``mosque-documents`` bucket through the API, which checks the permission,
size and magic bytes first. Downloads are short-lived signed URLs, issued
only to the mosque organization and to reviewers of the mosque's region.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, status
from pydantic import BaseModel

from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import Conflict, NotFound
from app.core.rate_limit import UPLOAD_PER_ACTOR
from app.core.storage import DOCUMENTS_BUCKET
from app.core.uploads import DOCUMENT_TYPES, clean_filename, read_upload
from app.modules.audit.service import record_success
from app.modules.identity.dependencies import ActorDep, ServicesDep, ensure_permission
from app.modules.mosque import repository as mosque_repo

router = APIRouter(tags=["mosque"])

DocumentType = Literal[
    "registration_certificate",
    "takmir_decree",
    "land_certificate",
    "domicile_letter",
    "chairperson_identity",
    "other",
]

_LIST = """
select id, document_type, original_filename, mime_type, file_size_bytes, scan_status,
       review_status, review_note, reviewed_at, created_at
  from mosque.mosque_documents
 where mosque_id = %s
 order by created_at desc, id desc
 limit 200
"""
_INSERT = """
insert into mosque.mosque_documents (mosque_id, document_type, storage_bucket, storage_object_path,
                                     original_filename, mime_type, file_size_bytes, checksum_sha256,
                                     uploaded_by)
values (%(mosque)s, %(type)s, %(bucket)s, %(path)s, %(name)s, %(mime)s, %(size)s, %(sha)s,
        %(actor)s)
returning id, document_type, original_filename, mime_type, file_size_bytes, scan_status,
          review_status, review_note, reviewed_at, created_at
"""


class MosqueDocumentView(BaseModel):
    id: uuid.UUID
    document_type: DocumentType
    original_filename: str
    mime_type: str
    file_size_bytes: int
    scan_status: Literal["pending", "clean", "infected", "failed"]
    review_status: Literal["pending", "approved", "rejected"]
    review_note: str | None
    reviewed_at: datetime | None
    created_at: datetime


class DownloadLink(BaseModel):
    url: str
    expires_at: datetime


@router.get("/mosques/{mosque_id}/documents")
async def list_documents(
    mosque_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[list[MosqueDocumentView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        if await mosque_repo.get_mosque(conn, mosque_id) is None:
            raise NotFound()
        result = await conn.execute(_LIST, (mosque_id,))
        rows = await result.fetchall()
    return envelope([MosqueDocumentView.model_validate(r) for r in rows])


@router.post("/mosques/{mosque_id}/documents", status_code=status.HTTP_201_CREATED)
async def upload_document(
    mosque_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    document_type: DocumentType,
    filename: Annotated[str, Query(min_length=1, max_length=255)],
) -> Envelope[MosqueDocumentView]:
    """Upload one document. The body is the raw file (PDF, JPEG, PNG or WebP)."""
    async with services.db.transaction(actor.token.claims) as conn:
        mosque = await mosque_repo.get_mosque(conn, mosque_id)
    if mosque is None:
        raise NotFound()
    await ensure_permission(
        services,
        request,
        actor,
        "mosque.document.upload",
        organization_id=mosque["organization_id"],
    )
    await services.limiter.hit(UPLOAD_PER_ACTOR, str(actor.profile_id))
    original = clean_filename(filename)
    upload = await read_upload(request, DOCUMENT_TYPES, services.settings.max_upload_bytes)
    path = f"mosque/{mosque_id}/{uuid.uuid4()}.{upload.extension}"
    await services.storage.upload(DOCUMENTS_BUCKET, path, upload.data, upload.mime_type)
    try:
        with domain_errors():
            async with services.db.transaction(actor.token.claims) as conn:
                result = await conn.execute(
                    _INSERT,
                    {
                        "mosque": mosque_id,
                        "type": document_type,
                        "bucket": DOCUMENTS_BUCKET,
                        "path": path,
                        "name": original,
                        "mime": upload.mime_type,
                        "size": upload.size,
                        "sha": upload.sha256,
                        "actor": actor.profile_id,
                    },
                )
                row = await result.fetchone()
                if row is None:
                    raise NotFound()
                await record_success(
                    conn,
                    services,
                    request,
                    actor,
                    action="mosque.document.upload",
                    resource_type="mosque_document",
                    resource_id=row["id"],
                    metadata={"document_type": document_type},
                )
    except BaseException:
        await services.storage.delete(DOCUMENTS_BUCKET, path)
        raise
    return envelope(MosqueDocumentView.model_validate(row))


@router.post("/mosques/{mosque_id}/documents/{document_id}/download")
async def document_download_link(
    mosque_id: uuid.UUID,
    document_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[DownloadLink]:
    """A signed URL valid for two minutes; RLS limits who can see the row.

    Only documents the malware scanner reported clean are signed: pending,
    infected and failed files stay private (quarantine).
    """
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            "select storage_bucket, storage_object_path, scan_status from mosque.mosque_documents"
            " where id = %s and mosque_id = %s",
            (document_id, mosque_id),
        )
        row = await result.fetchone()
        if row is None:
            raise NotFound()
        if row["scan_status"] != "clean":
            raise Conflict("This document has not passed the malware scan.")
        await record_success(
            conn,
            services,
            request,
            actor,
            action="mosque.document.download",
            resource_type="mosque_document",
            resource_id=document_id,
        )
    signed = await services.storage.signed_url(row["storage_bucket"], row["storage_object_path"])
    return envelope(DownloadLink(url=signed.url, expires_at=signed.expires_at))
