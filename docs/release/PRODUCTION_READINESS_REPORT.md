# Production Readiness Report — 2026-12-05

**Overall status: BLOCKED**

| Component | Evidence | Status |
|---|---|---|
| Supabase | ACTIVE_HEALTHY, PostgreSQL 17.12, 25 migrations applied | DONE_VERIFIED (schema only) |
| Web PWA | Railway deployment SUCCESS; public domain assigned | PARTIALLY_COMPLETE |
| FastAPI | Deployment FAILED at healthcheck; SMSW_DATABASE_URL missing | BLOCKED |
| Database runtime login | smsw_api wrapper exists but remains NOLOGIN | BLOCKED |
| Supabase Auth | 0 Auth users, 0 profiles | NOT_READY |
| Worker | No apps/worker and no Railway worker service | NOT_IMPLEMENTED |
| Realtime | Publication exists, 0 tables published | NOT_CONFIGURED |
| Storage uploads | Buckets exist; SMSW_SUPABASE_SECRET_KEY missing | BLOCKED |
| Business data | Core operational tables contain 0 records | NOT_READY |
| CI | Run 47522117980 SUCCESS | DONE_VERIFIED (CI only) |

Release blockers: configure smsw_api login and Railway SMSW_DATABASE_URL; configure SMSW_SUPABASE_SECRET_KEY if uploads are required; redeploy API and verify health/readiness/transaction; bootstrap first security_admin with TOTP MFA; verify Web API_ORIGIN; verify branch protection; execute production-safe authorization/RLS and E2E tests; implement worker/outbox lifecycle; replace frontend seed/AppContext business data by module; complete ISP registry/allocation/service lifecycle/privacy/report APIs.

Do not declare production-ready or 100% complete. Web deployment is healthy, but authoritative FastAPI data layer is not live. No business workflow has been verified end-to-end against production data.


Additional PWA/QA gap: manifest and referenced icons exist, but no service worker or browser E2E suite was found. Offline behavior, push notification lifecycle and install UX are not verified.

## Follow-up verification — 2026-12-05 (Railway configuration and administrator bootstrap)

- Owner confirmed Railway configuration was added. Railway API production service lists SMSW_DATABASE_URL, SMSW_SUPABASE_URL, SMSW_SUPABASE_PUBLISHABLE_KEY, SMSW_SUPABASE_SECRET_KEY and required security/encryption variable names. Secret values remain redacted.
- Railway @sejuta/api deployment 4ef24e60-bcb0-487c-a7d6-2cd79575082b is SUCCESS and service state is Online; @sejuta/web is also Online.
- Successful Railway healthcheck proves process liveness only, not a PostgreSQL transaction.
- Supabase runtime-role verification still reports smsw_api LOGIN=false, api_runtime LOGIN=false and zero current sessions for smsw_api. API-to-Postgres connectivity remains NOT_VERIFIED; verify the DSN targets the intended role and owner provisioning enabled its LOGIN.
- Supabase Auth UID 2961693a-efb6-43dd-972c-67fb6b9bd7cb exists, email is confirmed, and app.profiles row exists.
- Owner-requested bootstrap assignment created: platform_admin, platform scope, assignment dd9e3bfb-41b2-40d4-89dd-40e8b3943cc6. This is an explicit-grant role, not an all-powerful super_admin.
- platform_admin currently carries only integration.outbox.manage, organization.read and region.manage. It requires MFA; this account has zero verified MFA factors. Privileged use remains gated until TOTP enrollment.
- No security_admin or identity_admin grants were made to this identity. Governance requires distinct identities and independent approval for sensitive privilege elevation. No role catalogue entry named super_admin exists.
