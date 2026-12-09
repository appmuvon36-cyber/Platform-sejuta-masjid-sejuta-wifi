# SYSTEM_ARCHITECTURE_v1.1.md

## Sejuta Masjid, Sejuta WiFi

**Versi:** 1.1\
**Status:** Technical Baseline --- Ready for Engineering Breakdown\
**Tanggal:** 3 Desember 2026\
**Prinsip:** Dari Umat, Untuk Umat

------------------------------------------------------------------------

## 1. Tujuan dan status dokumen

Dokumen ini menetapkan arsitektur teknis normatif untuk platform Sejuta
Masjid, Sejuta WiFi. Dokumen menjadi acuan bagi desain sistem,
implementasi monorepo, backend FastAPI, frontend PWA,
Supabase/PostgreSQL, integrasi ISP, keamanan, observability, QA, dan
release management.

Dokumen ini melengkapi: - `MASTER_BUSINESS_BLUEPRINT_v1.1.md` -
`MASTER_PRD_v1.1.md` - `DATABASE_SCHEMA_v1.1.md`

Jika terdapat konflik, urutan otoritas adalah: 1. Keputusan bisnis yang
telah dikunci dalam Business Blueprint v1.1. 2. Ketentuan produk dan
privasi dalam Master PRD v1.1. 3. Arsitektur dan schema teknis pada
dokumen ini dan Database Schema v1.1. 4. Implementasi kode.

Perubahan terhadap prinsip bisnis atau boundary keamanan wajib melalui
Architecture Decision Record (ADR) dan revisi dokumen.

## 2. Product and system context

Platform adalah **Centralized Community Internet & Social Impact
Platform**. Platform mengelola program, bukan bertindak sebagai ISP
kecuali perusahaan memperoleh perizinan dan secara eksplisit memutuskan
perubahan model bisnis melalui revisi governance.

### 2.1 Stakeholder

-   Public visitor: menemukan program dan kampanye.
-   Household applicant: mendaftarkan minat pemasangan internet rumah.
-   Mosque organization: mengajukan dan memantau fasilitas masjid.
-   Regional coordinator: membantu operasi wilayah dengan akses
    terbatas.
-   ISP partner: mitra pelaksana pekerjaan yang ditugaskan.
-   Sponsor/advertiser: mendukung program atau membeli placement sesuai
    kontrak.
-   Customer support: menangani tiket dan eskalasi.
-   Super Admin: pusat kendali platform.
-   Finance/compliance operator: fungsi internal dengan akses terpisah
    dan prinsip least privilege.

### 2.2 Invariants bisnis

1.  Target default kampanye adalah 20 formulir minat valid.
2.  Formulir minat bukan kontrak pelanggan dan tidak mewajibkan
    pembelian.
3.  `TARGET_REACHED` bukan `CUSTOMER_ACTIVATED`.
4.  ISP dipilih dan ditugaskan oleh platform.
5.  ISP hanya mengakses pekerjaan dan data yang secara sah ditugaskan
    kepadanya.
6.  Fasilitas Free WiFi 12 bulan baru dimulai setelah kontrak/pendanaan,
    instalasi, dan aktivasi layanan terverifikasi.
7.  Tidak ada klaim layanan aktif tanpa bukti.
8.  Tidak ada komisi sebelum aktivasi tervalidasi sesuai kontrak.
9.  Data pribadi hanya diproses dan dibagikan untuk tujuan yang
    dijelaskan serta memiliki dasar pemrosesan yang sah.
10. Seluruh perubahan kritis dapat diaudit.

## 3. Architecture principles

-   **Platform-centric control:** semua kebijakan, alokasi, campaign,
    sponsor, iklan, finance, dan data governance dikendalikan platform.
-   **API-first:** frontend dan partner portal berkomunikasi melalui API
    FastAPI; tidak ada akses database langsung dari browser.
-   **Modular monolith first:** satu backend FastAPI dengan domain
    modules terpisah. Pisahkan menjadi service deployment hanya bila ada
    kebutuhan operasional terukur.
-   **Central PostgreSQL:** Supabase PostgreSQL adalah primary system of
    record.
-   **Explicit bounded contexts:** domain ownership, schema ownership,
    service boundaries, dan API contracts terdokumentasi.
-   **Least privilege:** akses berbasis role, organization, resource
    assignment, consent purpose, dan environment.
-   **Privacy by design:** minimisasi data, purpose limitation, consent
    records, retention, deletion workflows.
-   **Auditable operations:** semua perubahan penting menghasilkan audit
    event.
-   **No hidden business logic in frontend:** semua keputusan otoritatif
    ada di backend.
-   **Idempotent integrations:** webhook, assignment, activation,
    settlement dan notification harus tahan retry.
-   **Evidence-based state transitions:** status penting memerlukan
    bukti dan actor yang sah.
-   **Progressive national rollout:** ekspansi per wilayah hanya setelah
    coverage, ISP readiness, support, dan funding siap.

## 4. High-level architecture

``` mermaid
flowchart TB
  subgraph Clients["Client Applications"]
    PUB["Public Website / PWA"]
    HOME["Household Portal"]
    MOSQ["Mosque Portal"]
    ISP["Restricted ISP Portal"]
    SPON["Sponsor Portal"]
    ADMIN["Super Admin Console"]
  end

  subgraph Edge["Edge & Access"]
    CDN["CDN / WAF / DDoS Protection"]
    GW["FastAPI API Gateway / BFF"]
    AUTH["Supabase Auth + Token Validation"]
  end

  subgraph Backend["FastAPI Modular Monolith"]
    IAM["Identity & RBAC"]
    MOS["Mosque Management"]
    CMP["Campaign Engine"]
    SUB["Subscriber & Consent"]
    ISPREG["ISP Registry"]
    ALLOC["ISP Allocation & Job Dispatch"]
    WIFI["Mosque WiFi Lifecycle"]
    SPONS["Sponsor & CSR"]
    ADS["Advertising"]
    FIN["Finance & Commission"]
    SUP["Support"]
    NOTIF["Notification"]
    ANA["Reporting & Analytics"]
    AUD["Audit & Privacy"]
  end

  subgraph Data["Data Layer"]
    PG["Supabase PostgreSQL"]
    STO["Supabase Storage"]
    CACHE["Redis-compatible cache / rate limit (optional)"]
    QUEUE["Durable Job Queue / Outbox Worker"]
  end

  subgraph External["External Providers"]
    ISPNET["ISP Systems / Partner APIs"]
    WA["WhatsApp Provider"]
    EMAIL["Email Provider"]
    MAP["Maps / Geocoding"]
    PAY["Payment Gateway (if enabled)"]
    OBS["Monitoring / Error Tracking"]
  end

  PUB --> CDN
  HOME --> CDN
  MOSQ --> CDN
  ISP --> CDN
  SPON --> CDN
  ADMIN --> CDN
  CDN --> GW
  GW --> AUTH
  GW --> Backend
  Backend --> PG
  Backend --> STO
  Backend --> CACHE
  Backend --> QUEUE
  QUEUE --> ISPNET
  QUEUE --> WA
  QUEUE --> EMAIL
  QUEUE --> PAY
  Backend --> MAP
  Backend --> OBS
```

### 4.1 Trust boundaries

-   Browser/client: untrusted. Semua input divalidasi ulang backend.
-   Public API: internet-facing; wajib WAF, rate limit, schema
    validation, abuse detection.
-   Internal API/domain layer: hanya dapat diakses melalui authenticated
    service context.
-   ISP boundary: tenant-scoped, assignment-scoped, time-bound,
    purpose-bound.
-   Storage boundary: private bucket default; akses melalui signed URL
    berumur pendek.
-   Database boundary: hanya backend/worker dengan credential
    server-side.
-   Admin boundary: privileged access dengan MFA, step-up
    authentication, dan audit.

## 5. Deployment and monorepo topology

### 5.1 Recommended monorepo

``` text
sejuta-masjid-sejuta-wifi/
├── apps/
│   ├── web/                         # Public + household + mosque + ISP + sponsor portals
│   ├── admin/                       # Super Admin console (optional separate deployment)
│   ├── api/                         # FastAPI application
│   └── worker/                      # Background workers / scheduler entrypoint
├── packages/
│   ├── ui/                           # Shared UI components
│   ├── design-tokens/                # Tokens, themes, typography, spacing
│   ├── api-client/                   # Generated/typed API client
│   ├── schemas/                      # Shared OpenAPI-derived contracts
│   ├── auth/                         # Client auth helpers; no privileged logic
│   ├── config/                       # Shared lint/build configuration
│   └── analytics-events/             # Typed event names and payload schemas
├── services/
│   ├── integrations/                 # ISP, WhatsApp, email, maps, payment adapters
│   ├── notification/                 # Notification provider adapters
│   └── reporting/                    # Reporting exports and scheduled aggregates
├── infra/
│   ├── supabase/
│   │   ├── migrations/
│   │   ├── seed/
│   │   ├── config.toml
│   │   └── tests/
│   ├── deployment/
│   ├── observability/
│   └── security/
├── docs/
│   ├── MASTER_BUSINESS_BLUEPRINT_v1.1.md
│   ├── MASTER_PRD_v1.1.md
│   ├── SYSTEM_ARCHITECTURE_v1.1.md
│   ├── DATABASE_SCHEMA_v1.1.md
│   ├── adr/
│   ├── runbooks/
│   └── threat-model/
├── scripts/
├── .github/workflows/
├── AGENTS.md
├── CONTRIBUTING.md
├── SECURITY.md
├── README.md
└── package.json / pnpm-workspace.yaml / pyproject.toml
```

### 5.2 Service/repository boundaries

Use modular monolith initially. Each domain is an independently testable
module/repository package with its own: - domain entities and value
objects, - application use cases, - repository interfaces, - PostgreSQL
repository implementation, - API router/schemas, - authorization
policy, - event definitions, - unit and integration tests.

A module is not automatically a separate microservice. It may be
extracted later without changing public contracts.

Suggested backend structure:

``` text
apps/api/app/
├── main.py
├── core/
│   ├── config.py
│   ├── security.py
│   ├── authorization.py
│   ├── database.py
│   ├── errors.py
│   ├── logging.py
│   └── idempotency.py
├── modules/
│   ├── identity/
│   ├── organizations/
│   ├── mosques/
│   ├── campaigns/
│   ├── households/
│   ├── consent/
│   ├── isp_registry/
│   ├── isp_allocation/
│   ├── service_jobs/
│   ├── mosque_wifi/
│   ├── sponsors/
│   ├── advertising/
│   ├── finance/
│   ├── support/
│   ├── notifications/
│   ├── analytics/
│   └── audit/
├── shared/
│   ├── domain/
│   ├── events/
│   └── pagination/
└── tests/
```

### 5.3 Frontend applications

Recommended: - `apps/web`: public discovery, household, mosque, ISP
restricted and sponsor experiences, separated by route groups and policy
guards. - `apps/admin`: privileged Super Admin application with separate
deployment origin, stricter CSP, MFA and session policy.

Shared UI, design tokens, API client and schemas live in `packages/`.

## 6. Backend technology and implementation standards

### 6.1 FastAPI

-   Python 3.12+ (pin exact supported minor in lockfile).
-   FastAPI with Pydantic v2.
-   SQLAlchemy 2.x async or psycopg-based repository pattern; select one
    standard and do not mix persistence styles casually.
-   Alembic for schema migration orchestration, or Supabase migration
    workflow as canonical; never maintain two competing migration
    histories.
-   PostgreSQL transactions for multi-row business operations.
-   OpenAPI generated from FastAPI; versioned API contract.
-   Structured JSON logs with correlation IDs.
-   Background jobs via durable queue/outbox worker; do not rely on
    in-process `BackgroundTasks` for critical business jobs.

### 6.2 API conventions

-   Base path: `/api/v1`.
-   JSON request/response.
-   UUID identifiers.
-   UTC timestamps stored as `timestamptz`; render in user locale.
-   Pagination: cursor-based for high-volume lists; bounded page size.
-   Consistent error envelope:

``` json
{
  "error": {
    "code": "CAMPAIGN_NOT_ELIGIBLE",
    "message": "Campaign cannot transition to the requested state.",
    "request_id": "uuid",
    "details": {}
  }
}
```

-   Idempotency-Key required for sensitive
    create/submit/assignment/activation/settlement operations.
-   Optimistic concurrency using `version` or `updated_at` for admin
    state changes.
-   Never expose internal stack traces or database errors.

### 6.3 API domains and illustrative endpoints

  ----------------------------------------------------------------------------------------------------
  Domain                  Endpoint                                             Purpose
  ----------------------- ---------------------------------------------------- -----------------------
  Auth/Profile            `GET /api/v1/me`                                     Current user and
                                                                               effective permissions

  Mosque                  `POST /api/v1/mosques`                               Submit mosque

  Mosque                  `POST /api/v1/mosques/{id}/documents`                Upload verification
                                                                               document

  Campaign                `POST /api/v1/admin/campaigns`                       Admin create/approve
                                                                               campaign

  Campaign                `GET /api/v1/campaigns`                              Public discovery

  Interest                `POST /api/v1/campaigns/{id}/interests`              Submit interest form

  Consent                 `GET /api/v1/me/consents`                            View consent history

  ISP                     `POST /api/v1/isp/applications`                      ISP registration

  ISP                     `POST /api/v1/admin/isp/{id}/approve`                Admin approval

  Allocation              `POST /api/v1/admin/assignments`                     Create ISP assignment

  ISP Jobs                `GET /api/v1/isp/jobs`                               Assigned jobs only

  ISP Jobs                `POST /api/v1/isp/jobs/{id}/events`                  Submit job event

  WiFi                    `POST /api/v1/admin/mosque-services/{id}/activate`   Verify/activate service

  Sponsor                 `POST /api/v1/admin/sponsorships`                    Create sponsorship

  Ads                     `POST /api/v1/admin/ads`                             Create advertising
                                                                               campaign

  Finance                 `GET /api/v1/admin/finance/settlements`              Settlement oversight

  Audit                   `GET /api/v1/admin/audit-events`                     Search audit events
  ----------------------------------------------------------------------------------------------------

Endpoints are contract examples; detailed schemas, permission scopes and
response models must be defined before implementation.

## 7. Domain logic and workflows

### 7.1 Campaign lifecycle

``` mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> UnderReview
  UnderReview --> ChangesRequired
  ChangesRequired --> Draft
  UnderReview --> Approved
  Approved --> Published
  Published --> Collecting
  Collecting --> TargetReached
  Collecting --> Expired
  TargetReached --> ISPValidation
  ISPValidation --> CustomerConfirmation
  ISPValidation --> NeedsReallocation
  NeedsReallocation --> ISPValidation
  CustomerConfirmation --> Installation
  CustomerConfirmation --> Cancelled
  Installation --> ActivationPending
  ActivationPending --> Active
  Active --> RenewalReview
  RenewalReview --> Renewed
  RenewalReview --> Expired
```

A campaign may display 20/20 while still being under ISP validation. UI
must clearly distinguish interest target from actual service delivery.

### 7.2 Interest submission workflow

1.  User opens campaign.
2.  Backend checks campaign is published/collecting.
3.  User submits minimum necessary information.
4.  Backend validates phone verification and consent version.
5.  Backend applies duplicate/risk checks (phone, normalized address,
    household key, campaign rules).
6.  Backend stores application and immutable consent evidence.
7.  Campaign counter is updated transactionally from eligible unique
    records.
8.  Outbox event is written in the same transaction.
9.  Worker sends confirmation and campaign progress notifications.
10. User can correct or withdraw interest subject to lawful retention
    requirements.

Never use a raw browser-supplied counter. The count is a server-side
derived value.

### 7.3 ISP registry and allocation workflow

1.  ISP submits application and evidence.
2.  Platform reviews company identity, licensing/authority as
    applicable, coverage, service capacity, SLA, pricing, installation
    capability, security and privacy terms.
3.  Platform approves or rejects.
4.  Platform configures verified coverage and eligible packages.
5.  Target-reached campaign enters ISP validation.
6.  Platform selects ISP based on coverage, capacity, price, SLA,
    campaign funding and policy.
7.  Platform creates assignment with scope, purpose, data fields, due
    date and service contract.
8.  Only assigned ISP users can see the assigned job.
9.  ISP reports coverage result and installation events.
10. Platform validates evidence and customer consent before activation
    and commission.
11. Assignment is closed or escalated.

Allocation modes: - Single ISP per campaign (default). - Multi-ISP per
household cohort/lead, only when operationally justified. - Dedicated
ISP assignment for mosque service can differ from household ISP
assignment if contract and service quality allow.

### 7.4 ISP access model

ISP access is not database tenancy ownership. It is restricted task
execution: - tenant scope: partner organization; - resource scope:
assigned jobs only; - field scope: minimum required data; - purpose
scope: service feasibility/contact/installation; - time scope:
assignment validity; - action scope: permitted job transitions; - export
scope: disabled by default; exceptions require approval and audit.

### 7.5 Mosque WiFi service lifecycle

`PENDING_FUNDING → CONTRACTED → SCHEDULED → INSTALLED → ACTIVATION_PENDING → ACTIVE → RENEWAL_DUE → RENEWED / EXPIRED / SUSPENDED`

Service activation requires: - executed ISP/sponsor agreement; - funding
commitment or documented ISP subsidy; - installation evidence; - service
identifiers and package; - start/end dates; - platform verification. The
12-month period begins at verified activation, not campaign target
completion.

### 7.6 Advertising lifecycle

`DRAFT → REVIEW → APPROVED → SCHEDULED → ACTIVE → PAUSED / COMPLETED / REJECTED`

Advertising controls: - advertiser due diligence; - creative
moderation; - prohibited category policy; - placement and region; -
frequency caps; - budget and invoice; - impression/click measurement; -
fraud filtering; - transparent sponsored labeling. Ad targeting should
use contextual or aggregate regional attributes. Do not disclose or
repurpose identifiable household lead data for advertising.

### 7.7 Sponsor lifecycle

`PROSPECT → DUE_DILIGENCE → PROPOSED → CONTRACTED → FUNDED → ALLOCATED → REPORTING → CLOSED / RENEWAL`

Sponsor funds must be allocated through auditable ledger entries.
Restricted sponsorship cannot be silently redirected to another
campaign.

### 7.8 Finance and commission

-   Commission basis is an executed contract.
-   Commission eligibility is tied to verified activation event.
-   Reversal/chargeback rules are explicit.
-   Every financial entry is immutable; corrections use
    reversal/adjustment entries.
-   Reconciliation records partner statement and platform evidence.
-   No double payment for duplicate activation.
-   Separate operational records from accounting ledger.

## 8. Frontend, UX and design system

### 8.1 UX principles

-   Mobile-first PWA.
-   Lightweight, fast and accessible.
-   Clear distinction between interest, verified lead, customer order
    and active service.
-   No deceptive donation language.
-   Transparent package price and ISP identity before subscription
    agreement.
-   Accessible forms with save/resume where appropriate.
-   Clear consent, withdrawal and privacy controls.
-   Role-specific navigation; ISP portal must not expose admin
    navigation.

### 8.2 Application route groups

``` text
(public)
  /, /program, /campaigns, /campaigns/[slug], /masjid/[slug]
(household)
  /account, /my-interests, /my-installations, /privacy
(mosque)
  /mosque/dashboard, /mosque/profile, /mosque/campaigns, /mosque/services
(isp)
  /partner/onboarding, /partner/jobs, /partner/jobs/[id], /partner/profile
(sponsor)
  /sponsor/dashboard, /sponsor/programs, /sponsor/reports
(admin)
  /admin/overview, /admin/mosques, /admin/campaigns, /admin/households,
  /admin/isps, /admin/allocations, /admin/ads, /admin/sponsors,
  /admin/finance, /admin/services, /admin/privacy, /admin/audit, /admin/settings
```

### 8.3 Design system

Visual direction: trustworthy, community-oriented, modern, clean,
professional. Avoid excessive gradients, clutter, manipulative donation
visuals, and dark patterns.

Suggested base tokens (final values subject to design QA):

``` css
:root {
  --color-brand-900: #102F60;
  --color-brand-700: #1769C2;
  --color-brand-400: #56B8E8;
  --color-success-700: #15803D;
  --color-warning-700: #B45309;
  --color-danger-700: #B91C1C;
  --color-text-primary: #172033;
  --color-text-secondary: #5B6474;
  --color-surface: #FFFFFF;
  --color-surface-subtle: #F5F7FA;
  --color-border: #E2E8F0;
  --font-sans: Inter, Aptos, system-ui, sans-serif;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --content-max: 1200px;
}
```

Typography: - Body 14--16 px. - Labels 12--14 px. - H1 28--36 px
desktop, 24--30 px mobile. - H2 22--28 px. - Comfortable line-height
1.45--1.65.

Components: - Buttons: primary, secondary, tertiary, destructive;
loading/disabled states. - Form fields: label, hint, validation, error
and accessible focus. - Status badges: draft, review, collecting, target
reached, validation, active, expired. - Campaign progress:
server-derived count and clear denominator. - Tables: responsive cards
on mobile, pagination and filters. - Dialogs: confirmation for
privileged/destructive operations. - Toasts: non-sensitive feedback
only. - Empty, loading, error, offline and permission-denied states. -
Data table export controls require permission and audit.

### 8.4 Accessibility and responsive behavior

-   WCAG 2.2 AA target.
-   Keyboard navigation and visible focus.
-   Semantic HTML and screen-reader labels.
-   Color is never the only status signal.
-   Minimum touch target 44x44 CSS px.
-   Test 360px mobile width and common tablet/desktop widths.
-   Respect reduced motion and device accessibility settings.

## 9. Supabase and PostgreSQL architecture

-   Supabase PostgreSQL is the system of record.
-   Supabase Auth is the identity provider; application authorization is
    enforced in FastAPI and reinforced by RLS where applicable.
-   Supabase Storage private buckets for documents and evidence.
-   Realtime only for appropriate non-sensitive status updates; never
    use it as a substitute for authorization.
-   Database migrations are version-controlled and applied through a
    single canonical migration workflow.
-   No frontend direct writes to privileged business tables.
-   Service-role key is backend-only, never shipped to browser.
-   Use dedicated database roles with least privilege.
-   RLS enabled on exposed schemas/tables; test both allowed and denied
    paths.
-   Prefer private schema for internal tables; expose only approved API
    surfaces.
-   Use PostGIS only if actual geographic query needs justify it.
-   Add indexes for campaign status, normalized search fields,
    assignment lookup, timestamps, and foreign keys.
-   Use transactional outbox for reliable event dispatch.
-   Use soft deletion only where legally and operationally appropriate;
    privacy deletion workflow must also address storage and derived
    data.

## 10. Security architecture

### 10.1 Identity and privileged access

-   MFA mandatory for Super Admin and privileged operators.
-   Step-up authentication for sensitive operations.
-   Shorter session lifetime for privileged roles.
-   Secure, HttpOnly, SameSite cookies where cookie sessions are used.
-   CSRF protection for cookie-authenticated mutations.
-   Server-side session revocation.
-   Break-glass access controlled, time-bound and audited.
-   No shared admin accounts.

### 10.2 Authorization

Every request evaluates: 1. authenticated principal; 2. active account
and organization; 3. role and permission; 4. resource ownership or
assignment; 5. action-specific policy; 6. consent/purpose constraint
where personal data is involved; 7. record state and allowed transition.

Never trust a role or organization ID supplied by the client.

### 10.3 Data protection

-   TLS in transit.
-   Encryption at rest provided by infrastructure; additional
    field-level encryption for selected high-risk fields where
    justified.
-   Secrets stored in managed secret store.
-   PII minimization and masking.
-   No PII in logs, analytics events, URLs or error messages.
-   Private storage buckets and short-lived signed URLs.
-   Data retention schedule by data class.
-   Data subject request workflow: access, correction, withdrawal,
    deletion, objection as applicable.
-   Data breach response plan and incident register.
-   Data Processing Agreements and clear controller/processor allocation
    with ISP partners.

### 10.4 Application security

-   OWASP ASVS-aligned controls.
-   OWASP Top 10 testing.
-   Input validation and output encoding.
-   SQL injection prevention through parameterized queries/ORM.
-   SSRF protections for URL fetching/integrations.
-   File upload MIME, size, extension, malware scanning and quarantine.
-   Rate limits by IP, account, phone and endpoint.
-   OTP abuse controls.
-   Anti-enumeration responses.
-   CORS allowlist.
-   CSP, HSTS, X-Content-Type-Options, Referrer-Policy and frame
    protections.
-   Dependency scanning, secret scanning, SAST and container scanning.
-   Penetration test before national production rollout.

### 10.5 Audit requirements

Audit events for: - login/MFA/security events; - role/permission
changes; - ISP approval, suspension and allocation; - access to customer
PII; - data exports; - consent changes; - campaign state changes; -
sponsorship allocation; - ad publication; - financial adjustment and
settlement; - mosque WiFi activation/suspension/renewal; - privacy
requests; - break-glass access.

Audit records must be append-only to application roles. Restrict
database mutation rights and consider immutable external log archival.

## 11. Background jobs and event architecture

Use transactional outbox: 1. Business transaction writes domain change
and outbox event in one database transaction. 2. Worker claims event
with lease/lock. 3. Worker sends notification or invokes partner
integration. 4. Result stored with retry metadata. 5. Failed jobs go to
dead-letter queue after policy-defined attempts. 6. Operations dashboard
supports safe replay with idempotency.

Event examples: - `campaign.published` - `interest.submitted` -
`campaign.target_reached` - `isp.assignment.created` -
`isp.coverage.checked` - `installation.scheduled` -
`installation.verified` - `mosque_wifi.activated` -
`mosque_wifi.renewal_due` - `sponsorship.funded` -
`commission.eligible` - `privacy.request.created`

Events contain identifiers and minimal metadata, not unnecessary PII.

## 12. Integration architecture

Each external provider is behind an adapter interface: - ISP adapter:
API/webhook/manual secure workflow. - WhatsApp adapter. - Email
adapter. - Map/geocoding adapter. - Payment adapter, only if payments
are introduced. - Monitoring/analytics adapter.

Requirements: - credentials per provider stored in secret manager; -
signed webhook verification; - timestamp/replay protection; -
idempotency; - retries with exponential backoff and jitter; - circuit
breaker where appropriate; - timeout and rate limits; - webhook event
log and reconciliation; - manual fallback workflow with audit when
partner has no API.

No ISP is assumed to offer a standardized API. Initial partner operation
may use restricted portal and secure manual job updates.

## 13. Reliability, performance and scalability

Initial targets (to validate against budget and pilot): - Public
campaign pages: p95 API response under 500 ms for normal read paths,
excluding external providers. - Admin list APIs: p95 under 800 ms for
normal filtered queries. - Core platform availability target: 99.5%
during pilot; revisit for national rollout. - RPO/RTO defined with
hosting and backup capabilities before production. - Queue retry and
dead-letter monitoring. - Database connection pooling and query
monitoring. - CDN caching for public, non-personal campaign content. -
No caching of private PII responses in shared CDN. - Load tests at 10x
expected pilot concurrency before national expansion.

## 14. Observability and operations

-   Structured logs with request/correlation ID.
-   Metrics: request rate, error rate, latency, queue depth, worker
    failures, DB saturation, OTP delivery, ISP job aging, campaign
    conversion, service outages.
-   Distributed tracing across API, worker and provider adapters.
-   Alerting for security events and SLA breaches.
-   Dashboards by technical and business domain.
-   Runbooks for database recovery, partner outage, compromised admin
    account, data breach, failed worker, and ISP reassignment.
-   Separate production, staging and development environments.
-   Production data must not be copied to development without approved
    anonymization.

## 15. Testing strategy

-   Unit tests for domain logic and state machines.
-   Repository integration tests against PostgreSQL.
-   API contract tests from OpenAPI.
-   Authorization matrix tests for every role/resource/action.
-   RLS tests for allowed and denied paths.
-   Consent and privacy workflow tests.
-   Idempotency and retry tests.
-   Webhook signature/replay tests.
-   End-to-end tests for campaign-to-activation.
-   Accessibility tests.
-   Cross-browser/mobile responsive tests.
-   Load and soak tests.
-   SAST, dependency, secret and container scans.
-   Backup restore drill.
-   Disaster recovery rehearsal.
-   Manual security review and penetration test.

### Critical end-to-end acceptance flow

1.  Mosque submits application and is approved.
2.  Admin creates and publishes campaign.
3.  20 unique valid household interests are submitted.
4.  Campaign reaches target without false counter increments.
5.  Admin assigns approved ISP.
6.  ISP can see only assigned records and required fields.
7.  ISP reports coverage and installation.
8.  Household explicitly accepts actual package terms with ISP.
9.  Installation and service activation are verified.
10. Mosque WiFi service becomes active for 12 months.
11. Commission becomes eligible only after verified activation.
12. Sponsor allocation and all costs reconcile.
13. Audit trail proves each step and actor.

## 16. CI/CD and release governance

-   Protected main branch and required review.
-   CI: lint, type check, unit/integration tests, migration checks,
    security scans, build.
-   Migration review and backward compatibility.
-   No automatic production migration without approved release gate.
-   Deploy API, worker, web and admin with version compatibility.
-   Feature flags for gradual rollout.
-   Smoke tests after deployment.
-   Rollback plan for application releases.
-   Database rollback strategy must account for irreversible data
    changes; prefer forward-fix migrations.
-   Release checklist signed by product, engineering, security and
    operations owners.

## 17. Environment and secrets

Required environments: - local development; - shared development; -
staging/pre-production; - production.

Required secrets include Supabase server credentials, JWT verification
configuration, provider credentials, webhook secrets, email/WhatsApp
credentials, and encryption keys. Never commit secrets or place them in
client-side environment variables.

## 18. Open decisions requiring validation before production

1.  Exact ISP contract and service responsibility model.
2.  Legal classification of platform activities and relevant business
    licensing.
3.  Data controller/processor role per data flow.
4.  Final hosting topology and budget.
5.  Queue provider and worker deployment.
6.  OTP/WhatsApp provider and cost.
7.  Map/geocoding provider and privacy terms.
8.  Accounting/tax treatment of commission and sponsorship.
9.  RPO/RTO and backup retention.
10. Advertising policy and prohibited categories.
11. Final UI brand assets and logo.
12. Whether payment collection is in platform scope or directly by ISP.

## 19. Engineering Definition of Done

A feature is complete only when: - requirements and acceptance criteria
are met; - backend domain logic exists and is tested; - API contract is
documented; - frontend uses typed API client; - role and resource
authorization are tested; - audit events exist for sensitive actions; -
privacy/consent requirements are met; - loading, empty, error and
offline states are implemented; - telemetry and operational runbook are
available; - migrations are reviewed; - no mock/demo fallback replaces
required production integration; - QA evidence is attached to the
release record.

## 20. Final architecture decision

**Approved baseline v1.1:** centralized platform control, FastAPI
modular monolith, Supabase PostgreSQL system of record, PWA frontend,
restricted ISP assignment execution, central
advertising/sponsorship/finance management, privacy-by-design, and
auditable operations.

This document is an engineering baseline, not a claim that
implementation, legal review, security certification, or production
readiness has already been completed.
