# Implementation Progress — 2026-12-05

## Completed this pass
- Reviewed six baseline specifications, AGENTS.md and CONTRIBUTING.md.
- Audited repository tree, 142 web routes, 16 API routers, OpenAPI 164 paths / 194 operations, tests and migrations.
- Audited Supabase schemas, RLS, roles, migration history, Storage, Realtime and advisors.
- Corrected ISP active-organization test fixture.
- Added forward security migration to revoke PUBLIC EXECUTE on public.rls_auto_enable() and expanded disposable Supabase stub tests.
- Applied migrations 20261205110007, 20261205110008 and 20261205130000 to production after CI verification.
- Verified active_organization_id, runtime wrapper role attributes and function execute revocation.
- CI run 47522117980: Web, API, migration/RLS tests and Gitleaks SUCCESS.

## Phase status
| Phase | Status | Gate |
|---|---|---|
| 00 Repository/governance | BLOCKED | Branch protection/required checks not verifiable (GitHub 403) |
| 01 Database/identity | BLOCKED | smsw_api login and Railway SMSW_DATABASE_URL; first Auth user |
| 02 Authorization/audit | PARTIALLY_COMPLETE | Live RLS positive/negative tests after API DB connection |
| 03 Public/mosque | NOT_STARTED | After phases 00–02 |
| 04 Campaign | NOT_STARTED | After Phase 03 |
| 05 Household/privacy | NOT_STARTED | After Phase 04; preserve ADR 0003 |
| 06 ISP registry | NOT_STARTED | After Phase 05 |
| 07 Allocation/jobs | NOT_STARTED | After Phase 06 |
| 08 Service activation | NOT_STARTED | After Phase 07 |
| 09 Sponsorship/ads/finance | PARTIALLY_IMPLEMENTED in source; closure unverified | Real API/data integration |
| 10 Super Admin/regional | PARTIALLY_IMPLEMENTED in source | Complete governance and scopes |
| 11 Notifications/support/analytics | PARTIALLY_IMPLEMENTED; worker absent | Durable worker/outbox |
| 12 Security/performance/release | IN_PROGRESS | Runtime tests and release gates |
| 13 Pilot/rollout | NOT_STARTED | Legal, partner and operational readiness |

## Blocking configuration
Railway API lacks SMSW_DATABASE_URL and SMSW_SUPABASE_SECRET_KEY. smsw_api wrapper remains NOLOGIN until owner-managed password provisioning. Do not send credentials in chat; follow infra/supabase/runbooks/runtime-login-roles.md. No Supabase Auth user exists; product owner must choose distinct security_admin and identity_admin bootstrap identities and enroll TOTP MFA for both.

## Next work
1. Verify branch protection and required checks.
2. Provision API DB login/secret; deploy API; verify health/readiness/transaction.
3. Bootstrap first security admin and test Auth/MFA/revocation.
4. Run live cross-organization RLS tests.
5. Integrate public/mosque pages and remove replaced seed/state.
6. Complete campaign and household/privacy workflows under ADR 0003.
7. Implement ISP registry, assignment/job and service lifecycle APIs.
8. Build worker/outbox processing.
9. Complete real-data sponsor, ads, finance and reports.
10. E2E/security verification for every role and failure case.


PWA verification note: manifest and referenced icons exist; no service worker or browser E2E suite was found. Offline cache, install flow and push behavior remain future work and must be implemented/tested without redesigning existing UI.

## Follow-up verification — 2026-12-05 (Railway configuration and administrator bootstrap)

- Owner confirmed Railway configuration was added. Railway API production service lists SMSW_DATABASE_URL, SMSW_SUPABASE_URL, SMSW_SUPABASE_PUBLISHABLE_KEY, SMSW_SUPABASE_SECRET_KEY and required security/encryption variable names. Secret values remain redacted.
- Railway @sejuta/api deployment 4ef24e60-bcb0-487c-a7d6-2cd79575082b is SUCCESS and service state is Online; @sejuta/web is also Online.
- Successful Railway healthcheck proves process liveness only, not a PostgreSQL transaction.
- Supabase runtime-role verification still reports smsw_api LOGIN=false, api_runtime LOGIN=false and zero current sessions for smsw_api. API-to-Postgres connectivity remains NOT_VERIFIED; verify the DSN targets the intended role and owner provisioning enabled its LOGIN.
- Supabase Auth UID 2961693a-efb6-43dd-972c-67fb6b9bd7cb exists, email is confirmed, and app.profiles row exists.
- Owner-requested bootstrap assignment created: platform_admin, platform scope, assignment dd9e3bfb-41b2-40d4-89dd-40e8b3943cc6. This is an explicit-grant role, not an all-powerful super_admin.
- platform_admin currently carries only integration.outbox.manage, organization.read and region.manage. It requires MFA; this account has zero verified MFA factors. Privileged use remains gated until TOTP enrollment.
- No security_admin or identity_admin grants were made to this identity. Governance requires distinct identities and independent approval for sensitive privilege elevation. No role catalogue entry named super_admin exists.


## Follow-up audit — 2026-12-07 (current main / Supabase / Railway snapshot)

The latest read-only audit is documented in [IMPLEMENTATION_AUDIT_2026-12-07.md](../audit/IMPLEMENTATION_AUDIT_2026-12-07.md). It supersedes the counts and status statements above where the current evidence differs.

- Repository HEAD on `main`: `8768b9a8ccb9c2b6dd80ff16d1941340bf83632f` at audit start; audit report committed as `ff3797b6cf43419faac6384898b6901a385549d4`.
- Current tree inventory: 500 blobs, 142 web route files, 17 FastAPI routers, 33 migration files, and worker source under `apps/worker`.
- Supabase: ACTIVE_HEALTHY PostgreSQL 17.12; 33 applied migration records; 126 tables including managed schemas; 84 application-domain tables with RLS enabled; `smsw_api_login` and `smsw_worker_login` are LOGIN-enabled and NOBYPASSRLS. This supersedes earlier notes that those login roles were not provisioned.
- Supabase Auth currently has one user/profile and one role assignment; operational business records in mosque/campaign/household/ISP/dispatch/service/sponsor/finance/support/outbox remain empty.
- Railway production currently has two live services (`@sejuta/web`, `@sejuta/api`) with successful latest deployments and required API variable names present. There is still no Railway worker service.
- Current main includes ISP application, registry, provider-candidate read, and assigned-job APIs; therefore the old statement that `/api/v1/isp` routes are absent is obsolete. Platform assignment creation and mosque WiFi service lifecycle API remain missing.
- `AppContext.tsx` still imports seed datasets; full frontend real-data integration is incomplete. ISP registration and jobs pages already use the typed API client.
- Current Security Advisor reports leaked-password protection disabled (WARN) and the intentionally policy-less `app.reference_counters` table (INFO).
- No tests, build, staging, migration, production data mutation, or deployment were run in this audit pass.

### Corrected phase interpretation

Do not use the old phase table as proof that every domain remains unstarted. The code and database have advanced, but WORKING_VERIFIED status is not established. The next dependency-led implementation batch is: platform assignment API; mosque WiFi service lifecycle API and generated client; household operator/DSR completion under ADR 0003; remaining real-data portal integration; durable worker service and outbox handlers; reports API. The API contract's `terminate` action conflicts with the current service schema/state machine and requires an ADR before implementation.
