# Phase 00–02 Verification Report — 2026-12-05

**Repository:** appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi  
**Branch:** main  
**Audit snapshot commit:** 5676f7bc32d1abd4b1bc3a4b38d3d3710230c905  
**CI:** 47522117980 — completed / success  
**Supabase:** sanjpvhosguvctdktjdr  
**Railway:** 7e2f39d5-b396-4671-9f2d-4401bc97d8ea / production

## 1. Current gate status

| Phase | Status | Evidence / blocker |
|---|---|---|
| Phase 00 — Repository & Governance | BLOCKED | AGENTS.md exists; CI is green. GitHub branch-protection/ruleset state cannot be verified because the connected GitHub integration returns 403 for the branch-protection endpoint. Required checks enforcement is not proven. |
| Phase 01 — Database & Identity | BLOCKED | Supabase schema/migrations healthy, but no Auth users/profiles/organizations exist; smsw_api remains NOLOGIN and Railway lacks SMSW_DATABASE_URL. No live API database transaction can be verified. |
| Phase 02 — Authorization & Audit | PARTIALLY_COMPLETE | Actor active_organization_id, session organization selection, DB resolver and runtime wrappers are implemented; migrations 110007/110008 applied; RLS integration CI passes. Live runtime-role positive/negative tests remain blocked until API DB login is provisioned. |
| Phase 03 — Public Portal & Mosque Directory | NOT_STARTED | Roadmap gate requires Phase 00–02 completion. |

Do not report any phase as DONE_VERIFIED yet.

## 2. Business invariants and governance

Reviewed MASTER_PRD_v1.1, SYSTEM_ARCHITECTURE_v1.1, DATABASE_SCHEMA_v1.1, API_CONTRACTS_v1.1, RBAC_PERMISSION_MATRIX_v1.1, IMPLEMENTATION_ROADMAP_v1.1, AGENTS.md and CONTRIBUTING.md.

- Platform-centric governance; platform is not an ISP or public donation platform.
- Campaign default target: 25 valid household interest forms per mosque.
- Target reached does not imply ISP selection, installation or service activation.
- Free WiFi term: 12 months from independently verified service activation.
- Accepted ADR 0003: household data is platform-only; no household PII or home-internet lead is sent to ISP.
- ISP jobs are limited to assigned mosque service installation.
- AGENTS.md already prohibits fake/static business data, fake login, silent seed fallback and dead code.

## 3. Repository and API inventory

Recursive Git tree: 699 entries; 142 Next.js page route files; 16 FastAPI router modules; OpenAPI 164 paths / 194 operations; 25 API Python test files; 4 SQL test files; 25 migrations. apps/worker is absent. Railway has Web and API services only.

AppContext still imports lib/data/seed.ts and lib/data/portalsSeed.ts. Business state remains in memory. AGENTS.md also inventories hardcoded report metrics, Math.random references, sample installation evidence and picsum patterns. No bulk deletion was performed.

OpenAPI lacks /api/v1/isp/*, provider-candidate/assignment/job verification, service lifecycle, privacy request/consent lifecycle and /api/v1/reports/* endpoints.

## 4. Supabase actual state

Project ACTIVE_HEALTHY; PostgreSQL 17.12; 25 migration versions recorded.

- 81 domain tables; RLS enabled 81/81; FORCE RLS 0/81.
- Auth users/profiles/organizations: 0/0/0.
- Mosques/campaigns/households/interest forms: 0/0/0/0.
- ISP partners/assignments/jobs/WiFi services: 0/0/0/0.
- Sponsor/ad/finance/support/outbox operational records: 0.
- Geography reference data: 38 provinces, 514 cities/regencies, 7,285 districts, 83,762 villages.
- Buckets: mosque-documents private, public-media public; Storage policies 0.
- Realtime publication exists but 0 tables published.
- api_runtime/worker_runtime and smsw_api/smsw_worker wrappers are NOLOGIN/NOINHERIT/NOBYPASSRLS.
- active_organization_id exists.
- anon/authenticated/service_role EXECUTE on public.rls_auto_enable() is false.
- Security Advisor: zero WARN, one INFO for app.reference_counters with no direct policy (intentional deny-by-default).
- Performance Advisor: 153 unindexed FKs, 113 unused indexes; do not drop blindly.

Applied migrations: 20261205110007, 20261205110008, 20261205130000. No business data inserted, updated or deleted.

## 5. Railway actual state

- @sejuta/web: latest deployment SUCCESS; public domain sejutaweb-production.up.railway.app.
- @sejuta/api: latest deployment FAILED at healthcheck; runtime reports required database_url missing. SMSW_DATABASE_URL is absent. API has private endpoint sejutaapi and no public domain.
- SMSW_SUPABASE_SECRET_KEY is absent; upload/signed download remains unavailable and must fail closed.
- No worker service.
- Web API_ORIGIN variable exists but its value is redacted by the connected OAuth integration; verify against live API after deployment.

## 6. Commits and tests

Commits on main:
- b963a7a45ac1733bd0584c18ca263379bad191b0 — ISP context fixture capability alignment.
- 56cee5ea8aa08ad0b73454a2615d5f7c1265820d — forward security migration/test.
- 44442eb613c15f39774b2bfbd5ebefa9f6da3f97 — local Supabase event-trigger test stub.
- 5676f7bc32d1abd4b1bc3a4b38d3d3710230c905 — fix local event-trigger stub quoting.

CI run 47522117980: Web lint/typecheck/build/dependency audit SUCCESS; API Ruff/mypy/pytest/migration-RLS tests SUCCESS; Gitleaks SUCCESS.

## 7. Remaining P0 blockers

1. Verify and enforce branch protection for main; require Web, API and Gitleaks checks; block force-push/deletion. GitHub connector returns 403 for branch-protection inspection and exposes no write action.
2. Owner provisions smsw_api login password using the runtime login runbook and sets SMSW_DATABASE_URL in Railway as a secret. Do not send the completed DSN through chat.
3. Set SMSW_SUPABASE_SECRET_KEY if uploads/signed downloads are required.
4. Redeploy API and verify health, readiness, DB connection and a real transaction as smsw_api → api_runtime.
5. Create distinct security_admin and identity_admin Supabase Auth users; bootstrap with owner approval and enroll TOTP MFA for both.
6. Run live RLS allow/deny tests using actual runtime login role.
7. Verify Web API_ORIGIN against healthy API private endpoint.
8. Only after Phase 00–02 gates pass, begin Phase 03.

## 8. Release decision

Phase 00 BLOCKED; Phase 01 BLOCKED; Phase 02 PARTIALLY_COMPLETE; Phase 03 NOT_STARTED; production readiness BLOCKED. No claim of 100% completion is made.

## Follow-up verification — 2026-12-05 (Railway configuration and administrator bootstrap)

- Owner confirmed Railway configuration was added. Railway API production service lists SMSW_DATABASE_URL, SMSW_SUPABASE_URL, SMSW_SUPABASE_PUBLISHABLE_KEY, SMSW_SUPABASE_SECRET_KEY and required security/encryption variable names. Secret values remain redacted.
- Railway @sejuta/api deployment 4ef24e60-bcb0-487c-a7d6-2cd79575082b is SUCCESS and service state is Online; @sejuta/web is also Online.
- Successful Railway healthcheck proves process liveness only, not a PostgreSQL transaction.
- Supabase runtime-role verification still reports smsw_api LOGIN=false, api_runtime LOGIN=false and zero current sessions for smsw_api. API-to-Postgres connectivity remains NOT_VERIFIED; verify the DSN targets the intended role and owner provisioning enabled its LOGIN.
- Supabase Auth UID 2961693a-efb6-43dd-972c-67fb6b9bd7cb exists, email is confirmed, and app.profiles row exists.
- Owner-requested bootstrap assignment created: platform_admin, platform scope, assignment dd9e3bfb-41b2-40d4-89dd-40e8b3943cc6. This is an explicit-grant role, not an all-powerful super_admin.
- platform_admin currently carries only integration.outbox.manage, organization.read and region.manage. It requires MFA; this account has zero verified MFA factors. Privileged use remains gated until TOTP enrollment.
- No security_admin or identity_admin grants were made to this identity. Governance requires distinct identities and independent approval for sensitive privilege elevation. No role catalogue entry named super_admin exists.
