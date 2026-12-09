# Sejuta worker

Dedicated durable outbox consumer. The ISP document handler processes
`isp.document.scan_requested` events through private quarantine storage and ClamAV.
The mosque document handler processes `mosque.document.scan_requested` events:
it scans the file in the private `mosque-documents` bucket and records the
verdict with `mosque.settle_document_scan` (needs migration 20261209100000).

## Required Railway service configuration

Build from repository root using `apps/worker/Dockerfile`. Do not attach this
worker to the API database login.

Required environment variables (set in Railway secret manager, never commit values):

- `SMSW_WORKER_DATABASE_URL`: Supabase transaction-pooler DSN for a dedicated
  login granted membership in `worker_runtime`; the login must not have
  BYPASSRLS. Do not reuse `smsw_api` or a postgres owner credential.
- `SMSW_SUPABASE_URL`: HTTPS Supabase project origin.
- `SMSW_SUPABASE_SECRET_KEY`: server-only Storage credential.
- `SMSW_CLAMAV_HOST`: private network hostname of a ClamAV daemon.

Optional: `SMSW_CLAMAV_PORT` (3310), `SMSW_WORKER_ID`,
`SMSW_WORKER_LOGIN_ROLE` (default `smsw_worker_login`),
`SMSW_WORKER_POLL_SECONDS` (3), `SMSW_WORKER_BATCH_SIZE` (10),
`SMSW_WORKER_LEASE_SECONDS` (180), and
`SMSW_WORKER_MAX_DOCUMENT_BYTES` (20971520).

The process refuses to start if the database session cannot assume
`worker_runtime` with the configured dedicated login and without BYPASSRLS.
A missing or unavailable ClamAV service causes retry/backoff; documents remain
in quarantine and cannot be downloaded or approved. Unknown outbox event types
are not acknowledged as successful; they are retried and eventually dead-lettered.

## Provisioning dependency

The repository migration adds narrow worker grants and a private quarantine
bucket, but it is intentionally not applied automatically. A DBA must provision
the dedicated login membership and secret outside source control after approval.
The ClamAV service and Railway worker service must be provisioned separately.
