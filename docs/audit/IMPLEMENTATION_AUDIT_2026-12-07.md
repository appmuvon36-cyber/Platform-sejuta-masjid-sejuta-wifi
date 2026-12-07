# Existing Project Completion Audit — 2026-12-07

## Scope and evidence

Snapshot audited on 2026-12-07. Repository: `appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi`, branch `main`, HEAD `8768b9a8ccb9c2b6dd80ff16d1941340bf83632f`.

This report supersedes factual counts and status statements in the 2026-12-05 audit documents where they differ. The older reports are retained as historical evidence.

Sources inspected:
- `AGENTS.md`, `CONTRIBUTING.md`, baseline PRD, API contracts, database schema, RBAC matrix, system architecture and roadmap.
- ADR 0001, ADR 0002 and ADR 0003.
- Current recursive Git tree, FastAPI application/router modules, selected portal pages, typed API client, worker code and migration files.
- Read-only Supabase project metadata, table inventory, migration history, role attributes, Storage buckets/policies and Security Advisor.
- Read-only Railway production environment and service configuration.

No production data was changed. No migration was applied. No test, staging, build, or deployment was run.

## Repository inventory

| Item | Current observation |
|---|---|
| Branch / HEAD | `main` / `8768b9a8ccb9c2b6dd80ff16d1941340bf83632f` |
| Git tree | 500 tracked blob entries |
| Web route files | 142 page/layout route files |
| FastAPI routers | 17 router modules registered by `apps/api/app/main.py` |
| API domains | identity, audit, geography, public catalog, household, mosque, documents, content, notifications, sponsorship, advertising, finance, support, operations, partner and review |
| Worker source | Present under `apps/worker`; dedicated ISP document malware-scanning workflow |
| Supabase migration files | 33 files |
| Shared API client | Present; generated OpenAPI models plus domain client modules |
| PWA service worker | No service-worker/Workbox/Serwist implementation found in the current tree |
| Browser E2E | No Playwright/Cypress suite found in the current tree |

The current tree is ahead of the older `docs/audit/REPOSITORY_AUDIT.md`: that historical report said the worker was absent, counted 16 routers and 25 migrations. Those facts are no longer current.

## Supabase — read-only snapshot

Project `sanjpvhosguvctdktjdr` is `ACTIVE_HEALTHY`, PostgreSQL 17.12, region `ap-south-1`.

- 126 tables were returned across all inspected schemas, including Supabase-managed schemas.
- The 15 application domain schemas contain 84 tables; all 84 have RLS enabled.
- FORCE ROW LEVEL SECURITY is enabled on 0 of those 84 tables. Runtime roles are not table owners and have `BYPASSRLS=false`; this is not by itself proof of an RLS defect, but runtime authorization still requires the prescribed allow/deny verification.
- Migration history contains 33 applied records and matches the current repository's 33 migration files by the observed sequence.
- Reference data is populated: 38 provinces, 514 cities/regencies, 7,285 districts and 83,762 villages.
- Role and permission catalogs are populated (24 roles, 92 permissions, 144 role-permission mappings).
- One Auth user, one profile and one role assignment exist.
- Core operational records remain empty in the inspected tables: mosque, campaign, household, interest form, ISP partner, assignment, service job, mosque WiFi service, sponsorship, finance transactions/ledger, support ticket and outbox.
- Four Storage buckets exist: private `isp-document-quarantine`, private `isp-documents`, private `mosque-documents`, and public `public-media`. No Storage RLS policies were returned. Current application code uses server-side Storage access; browser-side direct private-bucket access must remain prohibited.
- Runtime login roles `smsw_api_login` and `smsw_worker_login` currently have LOGIN enabled, NOINHERIT and NOBYPASSRLS. Group roles `api_runtime` and `worker_runtime` are NOLOGIN, NOINHERIT and NOBYPASSRLS.

### Security Advisor

- WARN: Supabase Auth leaked-password protection is disabled. Enable it in Auth security configuration after owner approval and confirm the desired password policy.
- INFO: `app.reference_counters` has RLS enabled with no direct policy. This is currently consistent with intentional deny-by-default access; do not add a broad policy to silence the notice.

The current role attributes and migration count supersede the 2026-12-05 reports that described the runtime logins as unprovisioned and the migration history as 25/26 records. This audit did not establish a live API-to-PostgreSQL transaction.

## Railway — read-only production snapshot

Project ID: `7e2f39d5-b396-4671-9f2d-4401bc97d8ea`. Production environment contains two live services:

| Service | Source | Deployment | Observed configuration |
|---|---|---|---|
| `@sejuta/web` | Repository `main` | SUCCESS | Public Railway domain; variables `API_ORIGIN`, `PORT` |
| `@sejuta/api` | Repository `main` | SUCCESS | Private Railway network; healthcheck `/api/v1/health/live`; `SMSW_DATABASE_URL`, Supabase and security variable names are configured |

No worker service is present in the production environment. No Railway deployment was triggered by this audit. Secret values were not retrieved or displayed. A successful deployment/healthcheck is not evidence that API database transactions, Auth sessions or business workflows work end-to-end.

## Feature implementation matrix

Status meanings: WORKING requires verified end-to-end behavior; PARTIAL means code exists but one or more integration, authorization, data or operational gates remain; MISSING means the required application capability is not present; BROKEN requires reproducible failure evidence; NOT_INTEGRATED means separate pieces exist but are not connected end-to-end. No feature is marked WORKING from source presence alone.

| Domain | Evidence in current `main` | Status |
|---|---|---|
| Public discovery | Public routes and public catalog API exist; operational data is empty and seed/editorial dependencies remain | PARTIAL |
| Mosque onboarding and portal | Mosque registration/profile/campaign/document routes and UI exist; no live mosque records | PARTIAL |
| Campaign lifecycle | Create/read/review pieces and campaign schema exist; full state progression and live records not verified | PARTIAL |
| Household interest | Public submit/status flow and encrypted PII schema exist; no real interest records | PARTIAL |
| Privacy / consent / DSR | Privacy notice and consent foundations exist; complete data-subject-request API lifecycle is not present in the inspected household router | PARTIAL |
| ISP application / registry | `/api/v1/isp/applications` and `/api/v1/admin/isp/*` routes exist; ISP registration page uses typed API client | PARTIAL |
| ISP documents | Private quarantine upload, scan metadata and download gating exist in source; worker deployment/runtime is absent | PARTIAL |
| Provider selection | Provider candidate endpoint exists; no assignment-creation endpoint was found in the current partner router | PARTIAL |
| ISP assigned jobs | List/detail/accept/decline/schedule/status endpoints and a typed jobs page exist | PARTIAL |
| Mosque WiFi service lifecycle | Database schema/state machine exists; no FastAPI service lifecycle router/module is registered | MISSING |
| Sponsorship / CSR | Sponsor and admin API modules and schema exist; operational data is empty | PARTIAL |
| Advertising | Advertiser/campaign/placement/event API modules and schema exist; no live ad events | PARTIAL |
| Finance / ledger | Finance API module and ledger schema exist; no operational transaction/ledger data | PARTIAL |
| Super Admin / governance | Broad admin UI, identity, review, operations and finance routes exist; role-scoped workflow closure is unverified | PARTIAL |
| Regional operations | Geography and operations APIs exist; operational region records and reports API are absent/unverified | PARTIAL |
| Support / notifications | API modules and database tables exist; durable delivery worker is not deployed | PARTIAL |
| Analytics / reporting | Some database views and portal screens exist; dedicated reports API was not found in registered routers | NOT_INTEGRATED |
| Durable outbox | Outbox schema and scanner consumer code exist; no Railway worker service and no complete multi-domain event handler set | PARTIAL |
| PWA offline / push | Manifest exists; service worker and browser E2E are absent from the inspected tree | MISSING |

## Important business and privacy invariants

1. Default campaign target remains 25 valid household interest forms per mosque.
2. Free WiFi benefit is 12 calendar months starting only after independently verified service activation, not when a campaign target is reached or a job is scheduled.
3. ISP is a restricted service partner; platform owns provider selection and assignment.
4. **ADR 0003 is binding:** household data remains platform-only. ISP assignment applies to mosque service installation; household PII, home address and household interest records must not be exposed to ISP. Platform operators contact households outside the platform.
5. No commission or activation claim may be created without the required verified activation evidence and approved contract basis.
6. Legal terms, ISP pricing/contract, commission model, privacy notice legal review, retention and external messaging providers remain governed open decisions. Do not invent defaults.

## Integration gaps requiring implementation

### P0 — service lifecycle and assignment

- Add the missing FastAPI service domain for authorized service read, service creation after funding/contract prerequisites, installation verification, independent activation, service status and lifecycle history.
- Add platform-controlled assignment creation after candidate review; current candidate-read API does not complete provider selection/assignment.
- Connect mosque service UI and ISP job completion/evidence to the same service/job lifecycle.
- Generate OpenAPI and typed client from FastAPI; no hand-written duplicate contract models.
- Resolve the API contract/schema mismatch before exposing termination: API contract lists a `terminate` action, while the current service table/state machine has no `terminated` status or transition. Record the decision in an ADR before changing schema or behavior.

### P0 — privacy and household operations

- Complete scoped household operator workflows, consent history and DSR request lifecycle.
- Preserve ADR 0003: no ISP household lead, contact, phone, precise address or consent grant.
- Ensure all access/decryption is permission-scoped and audited.

### P0 — worker and outbox

- Provision a dedicated Railway worker service only after its service configuration, ClamAV network dependency and secrets are reviewed.
- Expand event handling beyond ISP document scanning only when each handler has an explicit owner, retry/idempotency semantics and failure/dead-letter policy.
- Keep the worker's database identity separate from API runtime and restrict it to owned event types.

### P1 — frontend integration

- `apps/web/lib/store/AppContext.tsx` still imports `lib/data/seed` and `lib/data/portalsSeed`; it remains a source of in-memory business state.
- Remove each seed/mock dependency only in the same change that replaces that screen with real typed API calls and honest loading/empty/error/offline states.
- Continue ISP pages using the existing `@sejuta/api-client` and preserve the current UI/design tokens.
- Add reports API and connect dashboard metrics to actual database-backed aggregates.

### P1 — security and release

- Address leaked-password protection WARN in Supabase Auth.
- Verify Storage access boundaries and ensure private documents remain accessible only through API-authorized short-lived URLs.
- Perform authorized runtime allow/deny and end-to-end checks only after the owner permits those checks; this audit did not run them.
- Confirm branch protection and required checks through GitHub settings; the current repository integration did not provide branch-protection evidence.

## Work restrictions and next execution order

This pass performed read-only audit only and committed this report. It did not change application source, schema, production data, Railway variables, or deployments. It did not run tests, staging, builds or live workflow transactions, in accordance with the current task restriction.

Recommended dependency order for the next implementation batch:
1. Service lifecycle API + generated contract + provider assignment API, with the terminate mismatch resolved first.
2. Household operator / consent / DSR API, honoring ADR 0003.
3. Connect existing mosque, campaign, ISP and Super Admin pages to the completed workflows and remove only the seed state replaced in that same change.
4. Complete worker event handlers and configure the separate Railway worker service after ClamAV and secret dependencies are confirmed.
5. Complete reporting APIs, support/notification delivery and remaining sponsor/ads/finance integrations.
6. Static checks first; runtime, integration and security tests only when explicitly allowed.

## Audit conclusion

The project is not a blank scaffold and must not be rebuilt. The database foundation, broad portal UI, FastAPI domain modules, ISP onboarding/job endpoints, security primitives and a document-scanning worker already exist. The most important remaining integration gaps are service lifecycle API, platform assignment creation, privacy/DSR operations, complete durable worker deployment/handlers, remaining portal seed replacement and reporting. Production readiness is **not verified**.
