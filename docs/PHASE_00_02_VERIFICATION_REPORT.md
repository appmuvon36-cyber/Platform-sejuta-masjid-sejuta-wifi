# Phase 00–02 Verification Report
**Project:** Sejuta Masjid, Sejuta WiFi  
**Verification date:** 2026-12-05 (UTC)  
**Repository:** `appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi`  
**Branch:** `main`  
**Baseline commit inspected:** `15205169fa2ac04c8a765cfbb44722d72fa9a725`  
**Supabase project:** `sanjpvhosguvctdktjdr`  
**Railway project:** `7e2f39d5-b396-4671-9f2d-4401bc97d8ea`

> This report records observed evidence only. A green CI run is not a phase-completion certificate. No production migration was applied during this verification.

## 1. Executive status

| Phase | Status | Reason |
|---|---|---|
| 00 — Repository & governance | `BLOCKED` | Baseline docs and CI exist and latest CI passed, but GitHub `main` is not protected; full local fresh-clone reproducibility and all code/security inventory checks are not evidenced in this run. |
| 01 — FastAPI, Supabase Auth & database | `BLOCKED` | Supabase schemas and migrations exist, but Auth has no users/profiles, runtime login roles are absent, Railway API service is only staged, and no live API-to-Supabase connection can be evidenced. |
| 02 — Organization context, RBAC & security | `BLOCKED` | Permission catalogue, RLS and audit structures exist, but session has no active organization context; API currently derives grants across all active memberships; critical ISP isolation and live runtime-role negative tests remain unverified. |

**Phase 00–02 are not DONE_VERIFIED. Phase 03 must not start.**

## 2. Canonical governance reviewed

Reviewed repository:
- `AGENTS.md`
- `CONTRIBUTING.md`

Reviewed uploaded canonical baseline:
- `MASTER_PRD_v1.1.md`
- `SYSTEM_ARCHITECTURE_v1.1.md`
- `DATABASE_SCHEMA_v1.1.md`
- `API_CONTRACTS_v1.1.md`
- `RBAC_PERMISSION_MATRIX_v1.1.md`
- `IMPLEMENTATION_ROADMAP_v1.1.md`

Implementation constraints retained:
- FastAPI is the only business-data access layer for clients.
- Supabase Auth is the identity provider; API validates JWT and derives authorization server-side.
- Deny-by-default, explicit organization/resource/region/field/time scope.
- ISP access is assigned-job-only and minimum-field.
- Append-only audit and step-up/dual approval for sensitive actions.
- No production fake/mock/demo data.
- Migrations require explicit product-owner approval before applying to Supabase.
- All changes go directly to `main`; no feature branch.

## 3. GitHub evidence

### Branch and commit
- `main` exists and points to `15205169fa2ac04c8a765cfbb44722d72fa9a725`.
- Latest commit: `ci(database): run Supabase migration and RLS suite on disposable Postgres`.
- Latest CI run: [47507797070](https://github.com/appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi/actions/runs/47507797070).
- CI conclusion: `success`.

### CI jobs verified
- Web job: Bun install, lint, typecheck, build and production dependency audit — all successful.
- API job: uv install, Ruff lint, type check, pytest and migration/RLS integration tests on disposable PostgreSQL — all successful.
- Secret scan: Gitleaks — successful.

### Governance finding
GitHub branch API reports `protected: false` and required status checks enforcement `off`. This is a Phase 00 blocker. The repository owner must enable branch protection/ruleset for `main` and require the CI checks; no claim is made that protection is active.

## 4. Supabase evidence

### Project identity
- Project ref: `sanjpvhosguvctdktjdr`
- Project name: `SMSWifidb`
- Region: `ap-south-1`
- Status: `ACTIVE_HEALTHY`
- PostgreSQL: `17.12.0.002`

### Applied migrations
Supabase reports 22 applied migrations:
- `20261205071610` through `20261205072843`: baseline foundation, identity, roles, audit, regions/mosques, campaigns, privacy/households, ISP registry, allocation/jobs, service lifecycle, integration/outbox, reporting views, RLS hardening.
- `20261205083001`–`20261205083003`: region-code import, interest-without-OTP, privacy notice.
- `20261205090001`–`20261205090004`: sponsorship/ads, finance ledger, support/notifications, content/media.
- `20261205100005`–`20261205100006`: household platform-only and household operator controls.

No migration was applied during this verification.

### Actual database state
- 123 tables were returned by the live catalog listing, including Supabase-managed schemas.
- Application/domain tables exist across `app`, `mosque`, `campaign`, `household`, `privacy`, `partner`, `dispatch`, `service`, `sponsor`, `ads`, `finance`, `support`, `audit`, `integration`, and `content`.
- RLS is enabled on all 81 application/domain tables in the queried business schemas.
- `FORCE ROW LEVEL SECURITY` is false on those tables. Runtime must therefore use non-owner, non-BYPASSRLS credentials and must not connect as table owner.
- `app.profiles` = 0 rows; `auth.users` = 0 rows.
- Reference data is present: 38 provinces, 514 cities, 7,285 districts, 83,762 villages; role catalogue 24, permission catalogue 86, role-permission links 138.
- `app.user_sessions` has no `active_organization_id` column.

### Database roles
Observed:
- `api_runtime`, `worker_runtime`, `analytics_reader`: NOLOGIN and NOBYPASSRLS.
- `smsw_api` and `smsw_worker`: absent.
- Supabase `service_role`: BYPASSRLS (must not be used as ordinary application runtime identity).
- Separate runtime login credentials and Railway binding are not complete/evidenced.

### Security Advisor findings
1. `public.rls_auto_enable()` is SECURITY DEFINER and EXECUTE is granted to `anon` and `authenticated`; Supabase flags both grants. Revoke public-facing execute rights or redesign exposure through a reviewed migration.
2. `app.reference_counters` has RLS enabled but no policies (informational finding). Verify intended access path and keep it inaccessible to application roles unless a narrowly scoped policy is justified.

### RLS policy review findings
- `dispatch.service_jobs` has an update policy whose `WITH CHECK` expression is `true`. This requires review against column-level grants, state transition triggers and actual runtime-role tests; it is not accepted as proof of safe ISP update isolation.
- `dispatch.isp_assignments` policies distinguish platform assignment permissions and active assigned ISP access.
- Current ISP helper design derives operational partner IDs from actor memberships; because API actor grants are built from all active memberships and there is no session-bound active organization, a multi-ISP member is not demonstrably restricted to one ISP context per session.
- `household.households` and `household.household_contacts` do not grant ordinary ISP access through the listed policies; however all negative cases must be proven using the actual runtime login role.
- `mosque.mosque_members` has a SELECT policy plus an ALL policy; PostgreSQL permissive policies combine with OR. Review whether the ALL policy unintentionally broadens read access to write-authorized actors.

## 5. FastAPI and identity audit

Existing implementation includes:
- JWT verification dependency and actor resolution.
- Supabase Auth session/cookie flow, CSRF and Origin enforcement.
- Profile, membership and platform/region role-assignment repositories.
- Explicit permission grants and MFA-aware permission filtering.
- Audit writes for authorization denials.
- API core modules for security headers, URL safety, rate limiting, idempotency and database transaction context.

Blocking gap confirmed in source:
- `Actor` contains memberships and assignments but no active organization context.
- `resolve_actor` loads every membership and builds grants for all active memberships.
- `app.user_sessions` has no active organization column.
- The RBAC baseline requires a single active ISP organization context per session.

The code must be changed as one coordinated API + migration + RLS + contract + test unit. A partial UI/header-only context is not acceptable. Do not trust an organization ID from request body or JWT without rechecking current membership, organization type/status and session binding.

## 6. Railway evidence

### Project and environment
- Project ID: `7e2f39d5-b396-4671-9f2d-4401bc97d8ea`
- Railway project display name: `loving-charisma`
- Environment: `production` (`3f6dd28a-c51c-4b87-a204-a3e6dec921d1`)

### API service
- `@sejuta/api` service ID: `d13a4c55-f1cf-42aa-aac1-f97bc7772486`
- State: `staged-create`; 13 staged changes.
- Source configured in staged config: repository above, branch `main`, root `/apps/api`.
- Dockerfile: `Dockerfile`.
- Healthcheck path: `/api/v1/health/live`.
- Private endpoint configured in staged config: `sejutaapi`.
- No deployment exists; no runtime logs or live health check can be provided.
- API service has no configured application secrets/DB variables in its current visible variable set. Values are redacted by the connected OAuth integration.

### Web service
- `@sejuta/web` service ID: `5fd70cab-3f02-4be4-813b-77aaab97683e`
- Existing latest deployment `28dce8e9-f684-4cbf-875a-ad783a506885` is `FAILED` at `BUILD_IMAGE`.
- Earlier failure diagnosis from the deployment record: `API_ORIGIN is required`.
- `API_ORIGIN` and API service changes are currently staged in the shared Railway patch; they are not live/applied.
- Latest deployment for the inspected commit was `SKIPPED`, not successful.

**Railway is not production-ready. No successful API deployment, web deployment, Supabase runtime connectivity or health/readiness evidence exists.**

## 7. Acceptance-test evidence matrix

| Requirement | Current evidence | Status |
|---|---|---|
| Invalid/expired JWT rejected | JWT verifier code and CI tests exist; no live Auth session | `READY_FOR_REVIEW` |
| Revoked membership denied | Membership status checked in code; runtime-role test not executed against live identities | `READY_FOR_REVIEW` |
| Organization ID spoofing/cross-org denied | Actor lacks session-bound active org; cross-org test evidence incomplete | `BLOCKED` |
| Unauthorized permission denied | Explicit grants and denial audit code exist; matrix not fully evidenced against live runtime role | `READY_FOR_REVIEW` |
| ISP sees only own active assignments | RLS policies/helpers exist, but active ISP session context is missing | `BLOCKED` |
| ISP cannot read global household/contact data | RLS policies deny generic ISP grants; live negative test not executed | `READY_FOR_REVIEW` |
| ISP cannot modify assignment | RLS separates assignment write permissions; actual login role tests missing | `READY_FOR_REVIEW` |
| Expired assignment denied | Assignment expiry policy/helper exists; multi-membership/session isolation unresolved | `READY_FOR_REVIEW` |
| Unauthorized role elevation denied | Approval/RBAC structures exist; runtime negative test not evidenced | `READY_FOR_REVIEW` |
| Export and financial adjustment denied | Role and approval structures exist; complete negative test matrix not evidenced | `READY_FOR_REVIEW` |
| Audit event recorded | Append-only triggers and API audit repository exist; live end-to-end audit test not executed | `READY_FOR_REVIEW` |
| Authorized workflows succeed | CI integration suite passes on disposable PostgreSQL; production runtime not deployed | `READY_FOR_REVIEW` |

These statuses describe code/test evidence maturity, not successful production verification.

## 8. Remaining blockers and required remediation

### P0 — Phase 00
1. Enable GitHub branch protection/ruleset on `main`, requiring CI checks and preventing force-push/deletion.
2. Complete and record fresh-clone install/lint/typecheck/test/build evidence and repository-wide secrets/dead-code/import/config review.
3. Confirm all workspace packages/apps are covered by CI, not only the current web/API jobs.

### P0 — Phase 01
1. Create dedicated login roles `smsw_api` and `smsw_worker` using the repository runtime-role runbook; NOINHERIT, NOBYPASSRLS, restricted grants and connection/time limits.
2. Provision credentials securely and bind Railway API variables without exposing secrets in source or client variables.
3. Deploy API service only after required configuration and migration gate are ready; verify readiness and a real authenticated DB transaction using `smsw_api`, not `postgres` or `service_role`.
4. Complete real Supabase Auth registration/session flow and profile provisioning; verify user, session, membership revocation and token rejection.
5. Resolve current web build failure and deploy web only after API origin is live and verified.

### P0 — Phase 02
1. Add session-bound active organization context to schema and session lifecycle; validate active membership and organization status/type server-side.
2. Restrict effective membership grants to the session's selected organization for organization-scoped roles; do not silently choose among multiple ISP memberships.
3. Update RLS helper(s) so ISP partner scope is derived from the current verified session context, active membership and active partner/assignment state.
4. Review `dispatch.service_jobs` update policy `WITH CHECK true`, `mosque.mosque_members` permissive policy combination and security-definer function grants.
5. Add regression tests for two ISP memberships, organization switching, membership revocation, assignment completion/cancellation/reassignment/expiry, spoofed organization IDs, household privacy, self-assignment, finance/export denial and audit outcomes.
6. Execute negative and positive tests with the actual `smsw_api` login role after it exists.

### Migration gate
No production migration was applied. The active organization session change and security-advisor remediations require a reviewed timestamped migration plus disposable PostgreSQL/RLS test evidence. Per `AGENTS.md`, applying it to Supabase requires explicit product-owner approval. This report does not grant that approval.

## 9. Next implementation sequence

1. Close Phase 00 branch protection and repository reproducibility evidence.
2. Complete Phase 01 runtime database roles, secret binding, Auth/profile/session provisioning and API deployment.
3. Implement Phase 02 session-bound organization context across API, database/RLS, OpenAPI/client and tests.
4. Re-run CI and live runtime-role security matrix; verify audit and authorized workflows.
5. Re-verify GitHub, Supabase and Railway evidence; only then mark Phase 00–02 `DONE_VERIFIED`.
6. Only after those gates pass, begin **Phase 03 — Public platform and mosque directory**: public-safe platform/region/mosque read APIs, real published region and mosque data, public visibility rules, mobile PWA pages, and accessibility tests.

## 10. Verification limitations

- GitHub workflow status is verified from Actions API; local workstation commands were not executed in this verification session.
- Supabase catalog, migrations, roles, policies and advisors were inspected read-only. No production mutation was made.
- Railway service configuration and deployment history were inspected. Pending changes were not accepted and no deployment was triggered.
- No credentials, access tokens, or secret values are reproduced in this report.
