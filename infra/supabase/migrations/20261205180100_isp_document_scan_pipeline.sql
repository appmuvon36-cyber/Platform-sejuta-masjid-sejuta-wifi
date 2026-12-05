-- ISP document quarantine, ClamAV scan bookkeeping and a narrowly scoped worker queue.
-- Non-destructive: adds a private quarantine bucket and scan metadata; no existing
-- business rows or objects are deleted. Apply only after explicit owner approval.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('isp-document-quarantine', 'isp-document-quarantine', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png']::text[])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
update storage.buckets set public = false, file_size_limit = 20971520,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']::text[]
where id = 'isp-documents';

alter table partner.isp_partner_documents
  add column if not exists scan_started_at timestamptz,
  add column if not exists scan_completed_at timestamptz,
  add column if not exists scan_engine text,
  add column if not exists scan_error_code text;
alter table partner.isp_partner_documents
  add constraint isp_partner_documents_scan_engine_check
    check (scan_engine is null or scan_engine ~ '^[a-z0-9_.-]{2,40}$'),
  add constraint isp_partner_documents_scan_error_code_check
    check (scan_error_code is null or scan_error_code ~ '^[A-Z0-9_]{2,64}$'),
  add constraint isp_partner_documents_scan_timestamps_check
    check (scan_completed_at is null or scan_started_at is not null);

grant select on partner.isp_partner_documents to worker_runtime;
grant update (scan_status, storage_bucket, storage_object_path, scan_started_at,
              scan_completed_at, scan_engine, scan_error_code)
  on partner.isp_partner_documents to worker_runtime;
drop policy if exists isp_documents_worker_select on partner.isp_partner_documents;
drop policy if exists isp_documents_worker_update on partner.isp_partner_documents;
create policy isp_documents_worker_select on partner.isp_partner_documents
  for select to worker_runtime
  using (storage_bucket in ('isp-document-quarantine', 'isp-documents'));
create policy isp_documents_worker_update on partner.isp_partner_documents
  for update to worker_runtime
  using (storage_bucket = 'isp-document-quarantine' and scan_status = 'pending')
  with check (
    (storage_bucket = 'isp-document-quarantine' and scan_status in ('pending', 'infected', 'failed'))
    or (storage_bucket = 'isp-documents' and scan_status = 'clean')
  );
grant execute on function audit.record(text, text, uuid, text, text, jsonb) to worker_runtime;

-- Scanner claims only its own event type and cannot lease unrelated outbox work.
create or replace function integration.claim_isp_document_scan_events(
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
      where o.event_type = 'isp.document.scan_requested'
        and o.attempts < o.max_attempts
        and ((o.status in ('pending', 'failed') and o.available_at <= now())
          or (o.status = 'processing' and o.locked_until < now()))
      order by o.available_at, o.occurred_at, o.id
      limit p_limit for update skip locked
   )
  returning e.*;
end
$$;
revoke all on function integration.claim_isp_document_scan_events(text, integer, interval) from public;
grant execute on function integration.claim_isp_document_scan_events(text, integer, interval) to worker_runtime;
