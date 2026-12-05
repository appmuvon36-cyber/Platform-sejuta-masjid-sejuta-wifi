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
