# Supabase Audit — 2026-12-05

Project SMSWifidb; ref sanjpvhosguvctdktjdr; region ap-south-1; ACTIVE_HEALTHY; PostgreSQL 17.12.

## Schema and data
- 25 migration versions recorded; repository also contains 25 migrations.
- 81 domain tables; RLS enabled 81/81; FORCE RLS 0/81.
- Auth users/profiles/organizations: 0/0/0.
- Mosques/campaigns/households/interest forms: 0/0/0/0.
- ISP partners/assignments/jobs/WiFi services: 0/0/0/0.
- Sponsors/sponsorships/advertisers/ad campaigns: 0/0/0/0.
- Finance transactions/ledger entries/support tickets/outbox events: 0/0/0/0.
- Reference geography: 38 provinces, 514 cities/regencies, 7,285 districts, 83,762 villages.

## Applied reconciliation
Applied and verified migrations:
- 20261205110007_session_active_organization
- 20261205110008_runtime_role_wrappers
- 20261205130000_revoke_public_rls_trigger_execute

app.user_sessions.active_organization_id exists. api_runtime/worker_runtime are NOLOGIN, NOINHERIT, NOBYPASSRLS. smsw_api/smsw_worker wrappers exist, remain NOLOGIN and are members of matching runtime roles. Login credentials have not been provisioned.

## Security and platform services
- anon/authenticated/service_role cannot EXECUTE public.rls_auto_enable(); Security Advisor has zero WARN findings.
- One INFO remains: app.reference_counters has RLS enabled without direct policy; intentionally deny-by-default.
- Storage buckets: mosque-documents (private), public-media (public); Storage policy count 0.
- Realtime publication exists but 0 tables are published.
- Performance Advisor: 153 unindexed FK findings and 113 unused-index findings. Do not drop unused indexes without workload evidence; prioritize FK indexes by query plans.

Outstanding: provision smsw_api login and Railway SMSW_DATABASE_URL; configure SMSW_SUPABASE_SECRET_KEY if uploads are needed; build worker/outbox processing; review FK indexes after real workloads exist.
