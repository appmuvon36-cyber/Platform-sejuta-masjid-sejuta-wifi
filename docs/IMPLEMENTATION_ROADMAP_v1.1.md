> **STATUS DOKUMEN: HISTORICAL / REFERENCE ONLY (5 Desember 2026).** Roadmap v1.1 tidak lagi menjadi urutan implementasi yang mengikat. Urutan pekerjaan ditentukan dari Master PRD, ADR aktif, arsitektur aktual, dependensi repository/database, risiko keamanan, dan status integrasi terkini. Jangan menganggap nomor fase sebagai indikator progress atau kewajiban urutan.

# IMPLEMENTATION_ROADMAP_v1.1
## Sejuta Masjid, Sejuta WiFi
**Status:** Proposed engineering sequence  
**Version:** 1.1  
**Delivery principle:** Build in gated, verifiable increments; do not mark a phase complete without repository, migration, test and runtime evidence.

---

## 1. Objective and delivery constraints

This roadmap translates the three technical baselines and Master PRD into an implementation sequence for a monorepo. It is a plan, not evidence that implementation has started or completed.

### 1.1 Canonical architecture

Suggested monorepo layout:

```text
/apps
  /web                 Public and household PWA
  /mosque              Mosque portal
  /isp                 ISP partner portal
  /admin               Super Admin and operations console
  /api                 FastAPI application
  /worker              Background jobs and scheduled processing
/packages
  /ui                  Shared UI primitives and design tokens
  /api-client          Generated/typed API client
  /schemas             Shared public contract schemas where appropriate
  /config              Shared lint, TypeScript and build configuration
/infra
  /supabase
    /migrations
    /seed
    /policies
  /deploy
  /observability
/docs
  MASTER_PRD_v1.1.md
  SYSTEM_ARCHITECTURE_v1.1.md
  DATABASE_SCHEMA_v1.1.md
  API_CONTRACTS_v1.1.md
  RBAC_PERMISSION_MATRIX_v1.1.md
  IMPLEMENTATION_ROADMAP_v1.1.md
```

The exact workspace tooling may be selected by the engineering team, but domain boundaries and access rules must remain intact. Do not create a second database or bypass FastAPI from client apps.

### 1.2 Non-negotiable delivery rules

- Supabase PostgreSQL is the system of record.
- Supabase Auth is the identity provider; FastAPI validates tokens and authorizes requests.
- Browser/mobile business data access goes through FastAPI.
- No mock/demo data in production workflows; fixtures are isolated to tests.
- ISP isolation and household privacy are release-blocking controls.
- Database migrations are versioned, reviewed and reversible where technically possible; destructive changes require an approved migration plan.
- No production deployment until all release gates pass.
- Do not claim “complete” based only on a successful build or a green CI job.

---

## 2. Phase overview

| Phase | Name | Primary output | Exit gate |
|---|---|---|---|
| 00 | Repository and governance foundation | Monorepo baseline, docs, CI, environment strategy | Reproducible local build and governance checks |
| 01 | Database foundation and identity | Core schemas, Auth integration, organizations and memberships | Migration + auth + tenant isolation tests pass |
| 02 | Authorization and audit foundation | Permission registry, policy service, audit trail, step-up hooks | Cross-tenant and deny-by-default tests pass |
| 03 | Public platform and mosque directory | Public pages, region/mosque data, public API | Public-safe data and accessibility tests pass |
| 04 | Campaign engine | Campaign lifecycle, review, publishing, target calculation | State machine and 20-interest target tests pass |
| 05 | Household interest and privacy | Form, consent, verification, privacy request lifecycle | PII projection, consent and abuse tests pass |
| 06 | ISP registry and partner onboarding | Application, review, partner org and service areas | Unapproved ISP has no operational access |
| 07 | Provider allocation and job execution | Selection, assignment, ISP job portal and evidence | Assigned-only access tests pass |
| 08 | Installation and service activation | Verification, activation, 12-month lifecycle | Activation preconditions and clock tests pass |
| 09 | Sponsorship, advertising and finance | Agreements, ads, ledger and reconciliation | Separation of duties and financial audit tests pass |
| 10 | Super Admin and regional operations | Domain dashboards, queues, controlled exports | Role/field scope and privileged action tests pass |
| 11 | Notifications, support and analytics | Notifications, tickets, operational reporting | Event reliability and aggregate privacy tests pass |
| 12 | Security, performance and release hardening | Threat review, load tests, recovery, runbooks | Production release gate signed off |
| 13 | Controlled pilot and national rollout | Pilot, feedback, staged regional expansion | Pilot KPIs and operational readiness met |

Phases may overlap only where dependencies are satisfied and the change does not weaken a gate. Do not start provider-facing production access before Phase 02, 05, 06 and 07 controls are verified.

---

## 3. Detailed phase plan

### Phase 00 — Repository and governance foundation

**Work**
- Confirm canonical repository, branch protection and code ownership.
- Add the six baseline documents and document precedence.
- Select package manager/workspace and pin runtime/tool versions.
- Establish formatting, linting, type checking, unit test and security scan pipelines.
- Define local, CI, preview and production environment variables/secrets.
- Establish migration ownership and deployment approval policy.

**Deliverables**
- Monorepo skeleton and workspace scripts.
- CI pipeline for every app and shared package.
- `.env.example` with names only, no secrets.
- Architecture decision records for key choices.
- Contribution guide and engineering Definition of Done.

**Acceptance**
- Fresh clone can install, lint, type-check and test.
- CI blocks merge on failed checks.
- No secrets committed.
- Build outputs are reproducible.

### Phase 01 — Database foundation and identity

**Work**
- Create schema namespaces and migration conventions.
- Implement identity profile, organization, organization membership and role-assignment foundations.
- Integrate Supabase Auth token validation in FastAPI.
- Implement account status, membership lifecycle and session context.
- Add baseline indexes, foreign keys, check constraints and timestamps.
- Establish separate runtime, worker, migration and reporting database credentials.

**Deliverables**
- Ordered SQL migrations.
- Auth/session endpoints.
- Organization/membership services.
- Database migration tests and seed data for automated tests only.

**Acceptance**
- New user can authenticate and receive a valid actor context.
- Disabled user and revoked membership are denied.
- Cross-organization data isolation tests pass.
- No client app can directly access protected business tables.

### Phase 02 — Authorization and audit foundation

**Work**
- Implement permission catalogue and policy evaluation service.
- Implement resource, organization, region, field and time scopes.
- Add dedicated DTO projections for public, mosque, ISP, finance and privacy roles.
- Implement append-only audit events and correlation IDs.
- Add step-up challenge/verification and approval workflow primitives.
- Implement RLS defense-in-depth policies and test harness.

**Deliverables**
- Permission registry and role mapping.
- FastAPI authorization dependencies/policies.
- Audit event service.
- Sensitive operation guard.
- Authorization matrix automated tests.

**Acceptance**
- Deny-by-default verified.
- ISP cannot enumerate household records or unassigned jobs.
- Mosque A cannot access Mosque B.
- Sensitive access and privileged mutations are audited.
- No single broad permission bypasses domain controls.

### Phase 03 — Public platform and mosque directory

**Work**
- Public platform information, region directory, mosque profiles and search.
- Mosque organization profile and membership UI.
- Responsive, accessible PWA foundations and shared UI package.
- Public API caching for safe, published content only.

**Acceptance**
- Public pages expose only approved fields.
- Search and pagination are bounded and rate-limited.
- Mobile usability, accessibility and SEO baseline pass.
- Mosque organization scope is enforced.

### Phase 04 — Campaign engine

**Work**
- Campaign create/request, review, approval, publish, pause and close.
- Configurable target with baseline default 20 valid household interests.
- Campaign progress aggregates and event history.
- Campaign eligibility, region and mosque validation.
- Explicit state machine and transition audit.

**Acceptance**
- Invalid state transitions are rejected.
- Only authorized platform operators approve/publish.
- Progress counts only valid, non-duplicate submissions under the approved rules.
- Target reached does not imply provider selected, installation complete or service active.

### Phase 05 — Household interest and privacy

**Work**
- Public interest form and submission receipt.
- Phone normalization, duplicate/risk controls and rate limiting.
- Privacy notice version, consent records and withdrawal handling.
- Verification workflow and household self-service status where supported.
- Privacy request intake, case assignment, resolution and retention checks.
- Separate field projections for each actor.

**Acceptance**
- Submission captures required notice and consent evidence.
- No public endpoint returns identifiable household information.
- Mosque portal receives aggregate-only data by default.
- ISP cannot access interests before an active assigned job.
- Withdrawal and privacy requests create auditable lifecycle events.

### Phase 06 — ISP registry and partner onboarding

**Work**
- ISP application, document upload, review, approval/rejection and suspension.
- ISP organization membership and operator invitation.
- Service area proposal and platform approval.
- Partner eligibility and compliance status.

**Acceptance**
- Applicant has access only to own application.
- Unapproved/suspended ISP cannot see jobs or household data.
- ISP cannot approve itself or modify platform eligibility.
- Documents are access-controlled and malware-scanned.

### Phase 07 — Provider allocation and job execution

**Work**
- Provider eligibility and candidate comparison.
- Platform-controlled provider selection and documented rationale.
- Assignment/work-order creation and expiry.
- ISP job list/detail with minimum field projection.
- Accept/decline, schedule, status and evidence submission.
- Reassignment and immediate access invalidation.

**Acceptance**
- ISP can see only jobs assigned to its organization.
- ISP cannot self-assign, change provider ID or enumerate other providers' work.
- Exact household contact/address appears only when required for active assigned work.
- All sensitive field reads and evidence downloads are audited.
- Completion submission is distinct from platform verification.

### Phase 08 — Installation and service activation

**Work**
- Installation evidence capture and review.
- Independent activation verification.
- Service activation, start/end date and 12-month benefit calculation.
- Service suspension, resume, termination and renewal due workflows.
- Mosque-safe service status display and notification events.

**Acceptance**
- Activation cannot happen without campaign eligibility, provider approval, agreement/funding, installation evidence and independent verification.
- 12-month period starts from verified activation timestamp.
- Reassignment or ISP suspension revokes affected access.
- Service lifecycle is auditable and idempotent.

### Phase 09 — Sponsorship, advertising and finance

**Work**
- Sponsorship inquiry, opportunity, agreement and benefit linkage.
- Ad campaign creation, review, approval, publishing and reporting.
- Finance transaction records, reconciliation and append-only ledger.
- Adjustment request and independent approval.
- Controlled financial exports.

**Acceptance**
- ISP and mosque roles cannot access platform finance.
- Ledger history is never overwritten.
- Initiator cannot approve own adjustment.
- Ad targeting defaults to contextual/aggregate, not household personal data.
- Sponsor and advertising operations remain separate from household consent.

### Phase 10 — Super Admin and regional operations

**Work**
- Permission-filtered dashboard and operational queues.
- Domain-specific admin screens: identity, campaign, ISP, allocation, privacy, service, finance, advertising, sponsorship, security.
- Region management and scoped reporting.
- Controlled export request/approval workflow.
- Configuration versioning and change audit.

**Acceptance**
- Super Admin UI exposes only granted capabilities.
- High-risk actions require step-up and independent approval as configured.
- Export is purpose-bound, expiring and audited.
- No “god mode” endpoint or UI-only bypass exists.

### Phase 11 — Notifications, support and analytics

**Work**
- Event/outbox pattern and worker retries.
- Email/SMS/WhatsApp provider adapters where approved.
- Notification preferences and delivery status.
- Support ticket lifecycle and assignment.
- Operational metrics and privacy-safe aggregate reports.

**Acceptance**
- Duplicate events do not create duplicate notifications or state changes.
- Failed delivery enters retry/dead-letter flow.
- Analytics do not leak identifiable household records.
- Reports enforce region and domain scope.

### Phase 12 — Security, performance and release hardening

**Work**
- Threat modeling and abuse-case review.
- Dependency, container, secret and static analysis.
- API penetration testing and authorization regression suite.
- Load, soak and database query performance tests.
- Backup/restore and disaster recovery rehearsal.
- Incident response, privacy incident and operational runbooks.
- Monitoring, alerting, log retention and service-level objectives.

**Acceptance**
- No unresolved critical/high security findings without documented risk acceptance.
- Restore test meets agreed RPO/RTO.
- Peak-load targets are met with measured evidence.
- ISP isolation, export, role elevation and activation tests pass.
- Production readiness review signed by engineering, security, operations and product owners.

### Phase 13 — Controlled pilot and national rollout

**Work**
- Select pilot regions and participating mosques using explicit readiness criteria.
- Train mosque operators, platform operations and approved ISP partners.
- Run limited campaigns and observe funnel, service quality and support load.
- Reconcile campaign submissions, allocations, installations and activations.
- Fix pilot findings before expanding region by region.

**Acceptance**
- Pilot campaign data is reconciled and auditable.
- Household complaints, privacy requests and ISP SLA issues have operational owners.
- Free WiFi activation and renewal rules are understood by participants.
- Expansion decision is evidence-based and formally approved.

---

## 4. Database migration sequence

Migrations should be small, ordered, idempotent where feasible, and reviewed against the database schema document.

| Migration group | Logical content | Depends on |
|---|---|---|
| `0001_platform_foundation` | Extensions, schemas, common enums/functions | None |
| `0002_identity_organizations` | Profiles, organizations, memberships, invitations | 0001 |
| `0003_roles_permissions` | Role catalogue, permission catalogue, grants | 0002 |
| `0004_audit_security` | Audit events, sessions metadata, approval records | 0002–0003 |
| `0005_regions_mosques` | Regions, mosque profiles and memberships | 0002 |
| `0006_campaigns` | Campaigns, state history, target configuration | 0005 |
| `0007_privacy_households` | Household interests, notices, consent, privacy requests | 0002, 0004, 0006 |
| `0008_isp_registry` | ISP organizations, applications, documents, service areas | 0002–0004 |
| `0009_allocation_jobs` | Provider selection, assignments, work orders | 0006–0008 |
| `0010_service_lifecycle` | Installation evidence, service records, activation, renewal | 0009 |
| `0011_sponsorship_ads` | Sponsor agreements, ad campaigns and placements | 0002, 0004 |
| `0012_finance_ledger` | Transactions, append-only ledger, adjustments, approvals | 0002–0004 |
| `0013_support_notifications` | Tickets, messages, notification/outbox records | 0002, 0004 |
| `0014_reporting_views` | Scoped aggregate views/materialized views | Domain tables |
| `0015_rls_hardening` | RLS policies, grants, policy regression tests | All relevant tables |

Actual migration filenames must be timestamped according to the repository convention. The group numbers above are logical ordering labels, not literal timestamp names.

### Migration safety checklist

- Confirm target project and environment before applying.
- Review SQL diff and dependencies.
- Add constraints/indexes with production-safe strategy.
- Backfill in bounded batches.
- Avoid destructive rename/drop in the same release as application cutover.
- Validate RLS under runtime roles, not only owner/service role.
- Capture migration result and schema version.
- Maintain rollback or forward-fix plan.
- Never use production personal data as development fixtures.

---

## 5. Frontend implementation order

1. Shared UI tokens, layout, responsive navigation, form primitives and error states.
2. Public PWA: home, region/mosque directory, campaign detail, FAQ and household form.
3. Household receipt/status and privacy request entry.
4. Mosque portal: profile, campaign request, progress aggregate and service status.
5. ISP portal: application, profile, assigned jobs, schedule, status and evidence.
6. Admin portal: review queues, campaign operations, ISP approval, allocation, service lifecycle.
7. Finance, sponsorship and advertising modules.
8. Regional dashboards, audit views and controlled export flows.

All frontend calls use the typed API client generated from the FastAPI OpenAPI contract. No frontend direct Supabase database access for business entities.

---

## 6. Backend implementation order

1. Settings, logging, request IDs, exception mapping and health checks.
2. Auth token validation and actor context.
3. Permission/policy service and field projection layer.
4. Audit/outbox infrastructure.
5. Domain modules in the same dependency order as migrations.
6. State machine services and idempotent command handlers.
7. Background worker and retry/dead-letter lifecycle.
8. Integrations and webhook adapters.
9. Reporting services with aggregate-only projections.
10. OpenAPI contract generation and compatibility tests.

Keep business rules in domain/service layers, not in route handlers. Route handlers should validate transport input, invoke a use case, and serialize a permitted response.

---

## 7. Cross-cutting test strategy

### Test layers

- Unit: validators, calculations, transition rules, policy decisions.
- Integration: FastAPI + PostgreSQL, migrations, RLS and transaction behavior.
- Contract: request/response schema, error codes and OpenAPI compatibility.
- Authorization: role × resource × field × workflow-state matrix.
- End-to-end: public submission through campaign target, allocation, installation and verified activation.
- Security: abuse, IDOR, enumeration, upload validation, export and privilege escalation.
- Performance: public campaign reads, submission bursts, admin queues and ISP job retrieval.
- Recovery: backup restore, worker replay, outbox retry and provider webhook replay.

### Critical end-to-end scenarios

1. Public visitor submits valid household interest and receives a safe reference.
2. Invalid/duplicate/rate-limited submissions are handled without inflating campaign progress.
3. Campaign reaches 20 valid interests and enters target-reached state only.
4. Platform reviews eligible ISP partners and records provider selection.
5. Platform assigns a job; only that ISP can access its limited job projection.
6. ISP submits installation and activation evidence.
7. Independent platform verifier approves activation.
8. Platform activates service; 12-month period starts at verified activation timestamp.
9. ISP access expires after completion/reassignment/suspension.
10. Household withdraws optional consent or submits a privacy request and the case is tracked.
11. Finance adjustment requires independent approval and produces append-only ledger evidence.
12. Audit and reporting roles see only their authorized scope.

---

## 8. Release gates

### Gate A — Architecture and schema
- PRD, architecture, schema and API contracts aligned.
- Migrations reviewed and applied to non-production environment.
- RLS and database grants tested.

### Gate B — Identity and privacy
- Auth and membership lifecycle tested.
- Permission and field-level projection tests pass.
- Public and mosque views do not expose household PII.

### Gate C — ISP and service operations
- Partner approval and assigned-job isolation tested.
- Evidence handling and access expiry tested.
- Activation preconditions and 12-month clock tested.

### Gate D — Admin, finance and governance
- Step-up, dual approval and audit verified.
- Export and role elevation controlled.
- Finance ledger is append-only.

### Gate E — Production readiness
- Security review, performance, backup/restore, observability and runbooks complete.
- No unresolved critical/high blockers without formal risk acceptance.
- Pilot operating procedures, support ownership and incident response ready.
- Explicit go/no-go approval recorded.

---

## 9. Suggested delivery cadence

Use evidence-based milestones rather than promising calendar dates before team capacity and repository state are known.

- **Milestone 1:** Phase 00–02 foundation.
- **Milestone 2:** Phase 03–05 public, campaign and household/privacy workflows.
- **Milestone 3:** Phase 06–08 ISP, assignment and activation lifecycle.
- **Milestone 4:** Phase 09–11 platform business operations and reporting.
- **Milestone 5:** Phase 12–13 hardening, pilot and staged rollout.

At each milestone publish:
- commit range and changed modules;
- migration IDs and environment applied;
- tests run and pass/fail evidence;
- authorization and privacy test results;
- known gaps and risks;
- explicit status: `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `READY_FOR_REVIEW`, or `DONE_VERIFIED`.

---

## 10. Definition of Done

A phase is `DONE_VERIFIED` only when:
- all scoped requirements are implemented;
- code is committed to the canonical repository;
- migrations are applied in the intended environment;
- automated tests pass and evidence is retained;
- authorization and field-level controls are verified;
- observability and failure handling exist;
- documentation and runbooks are updated;
- no unresolved blocker contradicts the phase acceptance criteria;
- reviewer/owner approval is recorded.

A successful build, merged PR, or green workflow alone is insufficient evidence of end-to-end completion.
