-- Malware scanning of mosque verification documents.
-- Source: SYSTEM_ARCHITECTURE §10.4 (upload malware scanning and quarantine);
--         IMPLEMENTATION_ROADMAP (documents are access-controlled and
--         malware-scanned). Follows the ISP document pipeline (20261205172242):
--         the same outbox worker and ClamAV daemon handle both.
--
-- Each new mosque document emits `mosque.document.scan_requested` in the same
-- transaction as its insert. The worker (worker_runtime) claims only that event
-- type, reads the file facts through mosque.document_for_scan, streams the
-- object from the private `mosque-documents` bucket to ClamAV and records the
-- verdict with mosque.settle_document_scan. The bucket is private and the API
-- signs download links only for clean documents, so a document waits in place
-- (quarantine) until it is clean; approval already requires scan_status = 'clean'.
-- Non-destructive; apply only after explicit owner approval.

alter table mosque.mosque_documents
  add column if not exists scan_completed_at timestamptz,
  add column if not exists scan_engine text,
  add column if not exists scan_error_code text;
alter table mosque.mosque_documents
  add constraint mosque_documents_scan_engine_check
    check (scan_engine is null or scan_engine ~ '^[a-z0-9_.-]{2,40}$'),
  add constraint mosque_documents_scan_error_code_check
    check (scan_error_code is null or scan_error_code ~ '^[A-Z0-9_]{2,64}$'),
  add constraint mosque_documents_scan_completed_check
    check ((scan_status = 'pending') = (scan_completed_at is null));

-- ---------------------------------------------------------------------------
-- Queue a scan for every new document (and for documents already waiting).
-- ---------------------------------------------------------------------------
create or replace function mosque.request_document_scan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform integration.enqueue('mosque_document', new.id, 'mosque.document.scan_requested',
                              jsonb_build_object('document_id', new.id));
  return null;
end
$$;
revoke all on function mosque.request_document_scan() from public;
create trigger request_document_scan after insert on mosque.mosque_documents
  for each row execute function mosque.request_document_scan();

select integration.enqueue('mosque_document', d.id, 'mosque.document.scan_requested',
                           jsonb_build_object('document_id', d.id))
  from mosque.mosque_documents d
 where d.scan_status = 'pending';

-- ---------------------------------------------------------------------------
-- Worker functions (worker_runtime only).
-- ---------------------------------------------------------------------------
create or replace function integration.claim_mosque_document_scan_events(
  p_worker text, p_limit integer default 10, p_lease interval default interval '2 minutes'
)
returns setof integration.outbox_events
language plpgsql security definer set search_path = ''
as $$
begin
  if p_worker !~ '^[A-Za-z0-9._-]{1,64}$'
     or p_limit not between 1 and 50
     or p_lease not between interval '10 seconds' and interval '10 minutes' then
    raise exception 'VALIDATION_ERROR: invalid scanner claim parameters' using errcode = '22023';
  end if;
  return query
  update integration.outbox_events e
     set status = 'processing', locked_until = now() + p_lease,
         locked_by = p_worker, attempts = e.attempts + 1
   where e.id in (
     select o.id from integration.outbox_events o
      where o.event_type = 'mosque.document.scan_requested'
        and o.attempts < o.max_attempts
        and ((o.status in ('pending', 'failed') and o.available_at <= now())
          or (o.status = 'processing' and o.locked_until < now()))
      order by o.available_at, o.occurred_at, o.id
      limit p_limit for update skip locked
   )
  returning e.*;
end
$$;

-- The facts the scanner checks the downloaded bytes against.
create or replace function mosque.document_for_scan(p_document uuid)
returns table (id uuid, storage_bucket text, storage_object_path text, mime_type text,
               file_size_bytes bigint, checksum_sha256 text, scan_status text)
language sql stable security definer set search_path = ''
as $$
  select d.id, d.storage_bucket, d.storage_object_path, d.mime_type, d.file_size_bytes,
         d.checksum_sha256, d.scan_status
    from mosque.mosque_documents d
   where d.id = p_document
$$;

-- Record a final verdict: 'clean', 'infected' or 'failed' (scan gave up).
-- Returns false when the document was already settled (a repeated event).
create or replace function mosque.settle_document_scan(p_document uuid, p_status text,
                                                       p_error_code text default null)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_doc mosque.mosque_documents%rowtype;
  v_mosque record;
begin
  if p_status not in ('clean', 'infected', 'failed') then
    raise exception 'VALIDATION_ERROR: scan status' using errcode = '22023';
  end if;
  if p_status = 'failed' and (p_error_code is null or p_error_code !~ '^[A-Z0-9_]{2,64}$') then
    raise exception 'VALIDATION_ERROR: a failed scan needs an error code' using errcode = '22023';
  end if;
  update mosque.mosque_documents
     set scan_status = p_status, scan_completed_at = now(), scan_engine = 'clamd',
         scan_error_code = case p_status when 'infected' then 'MALWARE_DETECTED'
                                         when 'failed' then p_error_code end
   where id = p_document and scan_status = 'pending'
  returning * into v_doc;
  if v_doc.id is null then
    return false;
  end if;

  perform audit.record(case p_status when 'clean' then 'mosque.document.scan'
                                     else 'mosque.document.scan_' || p_status end,
                       'mosque_document', v_doc.id,
                       case p_status when 'clean' then 'success' else 'failure' end,
                       upper(coalesce(v_doc.scan_error_code, p_status)),
                       jsonb_build_object('scanner', 'clamav', 'scan_status', p_status));
  if p_status = 'clean' then
    return true;
  end if;

  select m.name, m.organization_id into v_mosque from mosque.mosques m where m.id = v_doc.mosque_id;
  perform app.notify_profile(
    v_doc.uploaded_by, 'system',
    case p_status when 'infected' then 'Dokumen ditolak pemindai keamanan' else 'Dokumen gagal diperiksa' end,
    case p_status
      when 'infected' then 'Berkas "' || left(v_doc.original_filename, 120)
                           || '" terdeteksi berbahaya dan tidak dapat dipakai. Unggah ulang dari berkas asli yang bersih.'
      else 'Berkas "' || left(v_doc.original_filename, 120)
           || '" tidak dapat diperiksa keamanannya. Unggah ulang berkasnya.' end,
    '/mosque/documents', 'mosque_document', v_doc.id);
  if p_status = 'infected' then
    perform app.notify_permission_holders(
      'audit_event.read', 'system', 'Malware terdeteksi pada dokumen masjid',
      'Dokumen verifikasi ' || coalesce(v_mosque.name, 'masjid') || ' terdeteksi berbahaya dan dikarantina.',
      '/admin/audit', 'mosque_document', v_doc.id);
  end if;
  return true;
end
$$;

-- Schema usage only: the worker gets no table privileges in mosque.
grant usage on schema mosque to worker_runtime;
revoke all on function integration.claim_mosque_document_scan_events(text, integer, interval),
  mosque.document_for_scan(uuid), mosque.settle_document_scan(uuid, text, text) from public;
grant execute on function integration.claim_mosque_document_scan_events(text, integer, interval),
  mosque.document_for_scan(uuid), mosque.settle_document_scan(uuid, text, text) to worker_runtime;
