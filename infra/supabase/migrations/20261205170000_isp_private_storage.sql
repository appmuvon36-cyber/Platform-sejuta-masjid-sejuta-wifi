-- Private ISP legal/compliance document buckets.
-- New uploads enter quarantine and are promoted only after a successful malware scan.
-- Provisioning only; no existing objects or application data are modified.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('isp-document-quarantine', 'isp-document-quarantine', false, 20971520,
   array['application/pdf', 'image/jpeg', 'image/png']::text[]),
  ('isp-documents', 'isp-documents', false, 20971520,
   array['application/pdf', 'image/jpeg', 'image/png']::text[])
on conflict (id) do nothing;

-- The worker may read only ISP document metadata and may update only scan/storage
-- bookkeeping. It cannot review documents or access other partner domains.
grant usage on schema partner to worker_runtime;
grant execute on function audit.record(text, text, uuid, text, text, jsonb) to worker_runtime;
grant select on partner.isp_partner_documents to worker_runtime;
grant update (scan_status, storage_bucket, storage_object_path)
  on partner.isp_partner_documents to worker_runtime;

create policy isp_documents_worker_select
  on partner.isp_partner_documents for select to worker_runtime
  using (storage_bucket in ('isp-document-quarantine', 'isp-documents'));

create policy isp_documents_worker_update
  on partner.isp_partner_documents for update to worker_runtime
  using (storage_bucket in ('isp-document-quarantine', 'isp-documents')
         and scan_status = 'pending')
  with check (storage_bucket in ('isp-document-quarantine', 'isp-documents')
              and scan_status in ('clean', 'infected'));

-- No direct Storage object access is granted to anon/authenticated. FastAPI and
-- the dedicated worker use server-side credentials and short-lived signed URLs.


do $$
begin
  if exists (
    select 1 from storage.buckets
     where id in ('isp-document-quarantine', 'isp-documents')
       and (public is distinct from false
            or file_size_limit is null
            or file_size_limit > 20971520
            or not (coalesce(allowed_mime_types, '{}'::text[]) @> array['application/pdf', 'image/jpeg', 'image/png']::text[]))
  ) then
    raise exception 'ISP_PRIVATE_BUCKET_CONFIGURATION_INVALID';
  end if;
end
$$;
