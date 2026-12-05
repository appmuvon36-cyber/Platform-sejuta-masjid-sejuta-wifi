-- Private ISP legal/compliance document bucket.
-- Provisioning only; no existing objects or application data are modified.
-- Access is exclusively through the FastAPI StorageClient using server credentials.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'isp-documents',
  'isp-documents',
  false,
  20971520,
  array['application/pdf', 'image/jpeg', 'image/png']::text[]
)
on conflict (id) do nothing;
