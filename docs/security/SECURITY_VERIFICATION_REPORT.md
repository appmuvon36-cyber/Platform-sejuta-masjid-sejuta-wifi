# Security Verification Report — 2026-12-05

## Source controls found
JWT/JWKS verification; HttpOnly session/refresh cookies; session revocation; CSRF and Origin validation; CORS/Host allow-lists; deny-by-default RBAC; MFA/step-up; session-bound active ISP organization; Pydantic strict validation; parameterized psycopg SQL; rate limiting; CSP/security headers; URL safety; AES-256-GCM household encryption and HMAC deduplication; idempotency; audit events; MIME/size upload validation.

## Database verification
- RLS enabled 81/81 inspected domain tables; FORCE RLS 0/81.
- api_runtime/worker_runtime are NOLOGIN/NOINHERIT/NOBYPASSRLS.
- smsw_api/smsw_worker wrappers are NOLOGIN/NOINHERIT/NOBYPASSRLS and members of matching runtime roles.
- app.user_sessions.active_organization_id exists.
- anon/authenticated/service_role cannot EXECUTE public.rls_auto_enable().
- Security Advisor: one INFO (app.reference_counters RLS without direct policy), zero WARN.

## Outstanding risks
1. smsw_api login and Railway SMSW_DATABASE_URL are not provisioned; API not live.
2. No Auth users/profile; login/MFA not live-verified.
3. No live RLS allow/deny tests against actual runtime login.
4. ADR 0003: household data is platform-only; ISP job API must never expose household PII.
5. No apps/worker or Railway worker service; outbox/retry/dead-letter/notification delivery unverified.
6. Storage policy count 0; private bucket must remain API-only. SMSW_SUPABASE_SECRET_KEY missing; uploads fail closed.
7. Malware scanning/quarantine not evidenced.
8. 153 unindexed FK findings require query-plan review; 113 unused-index findings must not trigger blind deletion.
9. Branch protection/required checks unverified; GitHub connector returns 403.

No security control is declared production-verified solely from source presence or CI success.

## Follow-up verification — 2026-12-05 (Railway configuration and administrator bootstrap)

- Owner confirmed Railway configuration was added. Railway API production service lists SMSW_DATABASE_URL, SMSW_SUPABASE_URL, SMSW_SUPABASE_PUBLISHABLE_KEY, SMSW_SUPABASE_SECRET_KEY and required security/encryption variable names. Secret values remain redacted.
- Railway @sejuta/api deployment 4ef24e60-bcb0-487c-a7d6-2cd79575082b is SUCCESS and service state is Online; @sejuta/web is also Online.
- Successful Railway healthcheck proves process liveness only, not a PostgreSQL transaction.
- Supabase runtime-role verification still reports smsw_api LOGIN=false, api_runtime LOGIN=false and zero current sessions for smsw_api. API-to-Postgres connectivity remains NOT_VERIFIED; verify the DSN targets the intended role and owner provisioning enabled its LOGIN.
- Supabase Auth UID 2961693a-efb6-43dd-972c-67fb6b9bd7cb exists, email is confirmed, and app.profiles row exists.
- Owner-requested bootstrap assignment created: platform_admin, platform scope, assignment dd9e3bfb-41b2-40d4-89dd-40e8b3943cc6. This is an explicit-grant role, not an all-powerful super_admin.
- platform_admin currently carries only integration.outbox.manage, organization.read and region.manage. It requires MFA; this account has zero verified MFA factors. Privileged use remains gated until TOTP enrollment.
- No security_admin or identity_admin grants were made to this identity. Governance requires distinct identities and independent approval for sensitive privilege elevation. No role catalogue entry named super_admin exists.
