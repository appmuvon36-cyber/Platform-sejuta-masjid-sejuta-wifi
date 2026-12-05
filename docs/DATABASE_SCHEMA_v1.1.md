# DATABASE_SCHEMA_v1.1.md

## Sejuta Masjid, Sejuta WiFi

**Versi:** 1.1\
**Status:** Logical Data Model & Migration Baseline\
**Tanggal:** 3 Desember 2026

------------------------------------------------------------------------

## 1. Tujuan

Dokumen ini menetapkan logical database schema untuk platform Sejuta
Masjid, Sejuta WiFi. PostgreSQL pada Supabase menjadi system of record.
Seluruh akses bisnis dilakukan melalui FastAPI. Frontend dan ISP tidak
memiliki koneksi langsung ke database.

Dokumen ini mencakup: - domain dan ownership data; - entitas dan
relasi; - aturan integritas; - status/lifecycle; - indeks; - RLS dan
database roles; - consent dan privacy; - audit; - outbox dan background
processing; - migration strategy; - data retention.

Schema fisik final harus diturunkan menjadi migration SQL teruji. Nama
tabel dan kolom di bawah merupakan baseline normatif; penyesuaian teknis
harus dicatat melalui ADR.

## 2. Database principles

1.  PostgreSQL sebagai primary transactional database.
2.  UUID sebagai primary key untuk entitas bisnis.
3.  `timestamptz` untuk waktu; simpan UTC.
4.  `numeric(18,2)` untuk nilai uang; jangan gunakan floating point.
5.  Currency wajib eksplisit, default `IDR`.
6.  Foreign keys dan unique constraints untuk integritas.
7.  Status memakai enum atau constrained text; pilih konsisten per
    domain.
8.  Tabel PII dipisahkan secara logis dan aksesnya dibatasi.
9.  Semua tabel bisnis memiliki `created_at`, `updated_at` dan bila
    relevan `created_by`.
10. Perubahan finansial dan audit bersifat append-only.
11. Jangan menghapus data yang harus dipertahankan secara hukum; privacy
    deletion dilakukan melalui workflow terkontrol, anonymization atau
    erasure sesuai dasar hukum.
12. Jangan mengandalkan frontend untuk validasi integritas atau
    security.
13. RLS diterapkan pada tabel yang dapat terpapar melalui Supabase API;
    schema internal tidak diekspos.
14. Service-role key hanya di server dan tidak pernah di browser.

## 3. Schema namespaces

Recommended PostgreSQL schemas: - `app`: identity mapping, organizations
and shared entities. - `mosque`: mosque records and memberships. -
`campaign`: campaign and public progress. - `household`: household
applicants and interest forms. - `privacy`: consent, purpose and data
requests. - `partner`: ISP registry, contracts and coverage. -
`dispatch`: ISP assignments and jobs. - `service`: mosque internet
services and installation evidence. - `sponsor`: sponsors and
allocations. - `ads`: advertisers and advertising campaigns. -
`finance`: commissions, invoices, settlements and ledger. - `support`:
tickets. - `audit`: append-only audit records. - `integration`:
webhooks, outbox and provider logs. - `analytics`: approved
aggregates/materialized views.

Avoid exposing internal schemas through PostgREST. FastAPI owns
privileged access.

## 4. Shared conventions

### 4.1 Common columns

For mutable business tables: -
`id uuid primary key default gen_random_uuid()` -
`created_at timestamptz not null default now()` -
`updated_at timestamptz not null default now()` -
`created_by uuid null` - `updated_by uuid null` -
`version integer not null default 1` where optimistic concurrency is
required.

Use database trigger to update `updated_at` and increment version, or
enforce through repository layer consistently.

### 4.2 Identifiers

-   Internal UUIDs are not sequential.
-   Public campaign slug is unique and non-sensitive.
-   External ISP identifiers are stored separately with provider
    namespace.
-   Do not expose internal IDs as authorization secrets.

### 4.3 Money

Use `amount numeric(18,2)`, `currency char(3) not null default 'IDR'`.
Use immutable ledger entries; corrections use reversal entries.

### 4.4 PII

Store only necessary fields. Consider separating encrypted
contact/address fields from operational records. Searchable normalized
values should use keyed HMAC or other privacy-reviewed approach rather
than plain unsalted hashes for low-entropy data.

## 5. Identity and organization domain (`app`)

### 5.1 `app.profiles`

Maps Supabase Auth users to application profile.

  Column                    Type          Constraints
  ------------------------- ------------- ---------------------------------
  id                        uuid          PK, references `auth.users(id)`
  display_name              text          nullable
  phone_e164                text          nullable; protected
  phone_verified_at         timestamptz   nullable
  status                    text          active, suspended, closed
  preferred_locale          text          default `id-ID`
  created_at / updated_at   timestamptz   required

Do not duplicate passwords or auth secrets.

### 5.2 `app.organizations`

Represents mosque, ISP, sponsor, platform regional unit or other
organization.

  Column                       Type          Constraints
  ---------------------------- ------------- ----------------------------------------
  id                           uuid          PK
  organization_type            text          mosque, isp, sponsor, platform_region
  legal_name                   text          required
  display_name                 text          required
  registration_number          text          nullable, protected
  status                       text          pending, approved, suspended, rejected
  primary_contact_profile_id   uuid          FK profiles
  created_at / updated_at      timestamptz   required

### 5.3 `app.organization_members`

  Column            Type   Constraints
  ----------------- ------ -------------------------------------
  id                uuid   PK
  organization_id   uuid   FK organizations
  profile_id        uuid   FK profiles
  role_id           uuid   FK app.roles
  status            text   invited, active, suspended, removed
  unique                   `(organization_id, profile_id)`

### 5.4 `app.roles`, `app.permissions`, `app.role_permissions`

Roles include: - public_user; - household_user; - mosque_admin; -
mosque_staff; - regional_coordinator; - isp_admin; - isp_operator; -
sponsor_admin; - support_agent; - finance_operator; -
compliance_operator; - super_admin.

Permission keys should be action-oriented, e.g. `campaign.publish`,
`isp.assignment.create`, `customer.pii.read_assigned`,
`finance.settlement.approve`, `ads.publish`, `privacy.request.resolve`.

A role is not sufficient by itself. Resource scope and policy checks are
mandatory.

### 5.5 `app.user_sessions` (optional application metadata)

Do not store raw access tokens. Store session metadata only if required
for revocation, risk analysis or privileged session controls.

## 6. Mosque domain (`mosque`)

### 6.1 `mosque.mosques`

  -----------------------------------------------------------------------
  Column                  Type                    Constraints
  ----------------------- ----------------------- -----------------------
  id                      uuid                    PK

  organization_id         uuid                    unique FK organizations

  slug                    text                    unique

  name                    text                    required

  description             text                    nullable

  address_id              uuid                    FK app.addresses

  mosque_type             text                    nullable

  verification_status     text                    draft, submitted,
                                                  under_review, verified,
                                                  rejected, suspended

  public_visibility       boolean                 default false

  verified_at             timestamptz             nullable

  verified_by             uuid                    FK profiles, nullable

  created_at / updated_at timestamptz             required
  -----------------------------------------------------------------------

### 6.2 `mosque.mosque_members`

Maps organization members to mosque-specific responsibilities. Include
`mosque_id`, `profile_id`, `role`, `status`, `valid_from`,
`valid_until`.

### 6.3 `mosque.mosque_documents`

Store metadata only; file bytes in private Supabase Storage. - `id` -
`mosque_id` - `document_type` - `storage_object_path` -
`original_filename` - `mime_type` - `file_size_bytes` - `checksum` -
`review_status` - `reviewed_by` - `reviewed_at` - `retention_class`

Do not store public URLs for private documents.

## 7. Address and geography (`app`)

### 7.1 `app.addresses`

-   `id uuid`
-   `country_code char(2)` default `ID`
-   `province_code`, `province_name`
-   `city_code`, `city_name`
-   `district_code`, `district_name`
-   `village_code`, `village_name`
-   `postal_code`
-   `address_line_encrypted` or protected text
-   `location geography(Point,4326)` optional if PostGIS enabled
-   `location_precision` (exact, approximate, area_only)
-   `created_at`, `updated_at`

Precise household coordinates are high-risk data. Collect only when
needed for coverage/install, explain purpose, restrict access, and avoid
public display.

### 7.2 Geography reference tables

Optional normalized reference tables: - `app.provinces` - `app.cities` -
`app.districts` - `app.villages`

Use trusted official reference data and maintain version/source
metadata. Do not hardcode changing administrative data into frontend.

## 8. Campaign domain (`campaign`)

### 8.1 `campaign.campaigns`

  ------------------------------------------------------------------------
  Column                  Type                    Constraints
  ----------------------- ----------------------- ------------------------
  id                      uuid                    PK

  mosque_id               uuid                    FK mosque.mosques

  slug                    text                    unique

  title                   text                    required

  summary                 text                    required

  description             text                    nullable

  target_interest_count   integer                 default 25, check \> 0

  status                  text                    draft, under_review,
                                                  changes_required,
                                                  approved, published,
                                                  collecting,
                                                  target_reached,
                                                  isp_validation,
                                                  customer_confirmation,
                                                  installation,
                                                  activation_pending,
                                                  active, renewal_review,
                                                  renewed, expired,
                                                  cancelled, rejected

  published_at            timestamptz             nullable

  collection_deadline     timestamptz             nullable

  target_reached_at       timestamptz             nullable

  public_progress_count   integer                 optional cache only;
                                                  never source of truth

  created_by              uuid                    FK profiles

  approved_by             uuid                    FK profiles nullable

  created_at / updated_at timestamptz             required
  ------------------------------------------------------------------------

`public_progress_count` must be derived or transactionally maintained
from eligible unique interest records; reconciliation job must detect
drift.

### 8.2 `campaign.campaign_events`

Append-only state transition log: - campaign_id; - from_status; -
to_status; - actor_profile_id; - reason_code; - notes_redacted; -
evidence_reference; - occurred_at; - request_id.

### 8.3 `campaign.campaign_media`

Private/public media metadata with moderation status, storage path, alt
text and display order.

### 8.4 `campaign.campaign_sponsor_links`

Links campaigns to sponsor allocations, with agreed scope and amount;
avoid storing sponsor money only as a free-text field.

## 9. Household and interest domain (`household`)

### 9.1 `household.households`

Represents a household applicant; avoid assuming one phone equals one
household. - `id uuid` - `primary_profile_id uuid` FK profiles -
`address_id uuid` FK addresses - `household_reference` internal
non-meaningful identifier - `verification_status` - `created_at`,
`updated_at`

Access to address is tightly restricted.

### 9.2 `household.interest_forms`

  -------------------------------------------------------------------------
  Column                    Type                    Constraints
  ------------------------- ----------------------- -----------------------
  id                        uuid                    PK

  campaign_id               uuid                    FK campaigns

  household_id              uuid                    FK households

  submitted_by_profile_id   uuid                    FK profiles

  preferred_package_id      uuid                    nullable FK
                                                    partner.isp_packages

  preferred_isp_id          uuid                    nullable FK
                                                    partner.isp_partners

  status                    text                    submitted,
                                                    phone_verified, valid,
                                                    invalid, withdrawn,
                                                    referred, converted,
                                                    closed

  submitted_at              timestamptz             required

  validated_at              timestamptz             nullable

  withdrawn_at              timestamptz             nullable

  invalid_reason_code       text                    nullable

  deduplication_key         text                    protected keyed digest

  created_at / updated_at   timestamptz             required
  -------------------------------------------------------------------------

Unique business rule: one eligible interest per household per campaign.
Enforce via unique `(campaign_id, household_id)` where appropriate, with
a reviewed policy for shared/multi-unit addresses.

### 9.3 `household.interest_status_events`

Append-only status history with actor, reason and timestamp.

### 9.4 `household.customer_subscriptions`

Use only when platform has a lawful operational role in tracking
subscription state. It is not automatically the legal ISP customer
contract. - `id` - `household_id` - `isp_partner_id` -
`external_subscription_reference` encrypted/protected -
`package_snapshot` - `status` - `activated_at` - `terminated_at` -
`verification_source` - `verified_by` - `created_at`, `updated_at`

The legal contract/customer relationship with ISP must be described
accurately. Avoid representing platform as service provider if it is
not.

## 10. Privacy and consent domain (`privacy`)

### 10.1 `privacy.processing_purposes`

-   purpose code;
-   name;
-   description;
-   controller organization;
-   retention period;
-   lawful basis classification;
-   active flag;
-   version.

### 10.2 `privacy.consent_notices`

Immutable versioned notice content and metadata: - `id` -
`notice_code` - `version` - `locale` - `content_uri` or content
snapshot - `effective_at` - `retired_at` - `checksum`

### 10.3 `privacy.consent_records`

-   `id`
-   `profile_id` / `household_id`
-   `purpose_id`
-   `notice_id`
-   `consent_status` (granted, withdrawn, not_required where legal basis
    differs)
-   `captured_at`
-   `withdrawn_at`
-   `capture_channel`
-   `ip_risk_metadata` (minimized; do not store raw IP unless justified)
-   `evidence_reference`
-   `created_at`

Separate consent for: - platform program administration; - sharing
specified lead fields with assigned ISP for
coverage/contact/installation; - marketing communications; - optional
analytics or other purposes.

Do not bundle optional marketing consent with required
service-processing consent.

### 10.4 `privacy.data_access_grants`

A grant is a time-bound, purpose-bound access record, not a replacement
for authorization. - `id` - `recipient_organization_id` -
`resource_type` - `resource_id` - `purpose_code` - `allowed_fields`
JSONB allowlist - `valid_from` - `valid_until` - `revoked_at` -
`approved_by` - `consent_record_id` nullable - `status`

### 10.5 `privacy.data_access_events`

Append-only access log: - actor; - recipient organization; - resource; -
action (view, download, export, update); - fields accessed (field names
only); - purpose; - grant ID; - request ID; - timestamp; - outcome.

Do not copy sensitive field values into access logs.

### 10.6 `privacy.data_subject_requests`

Supports access, correction, deletion, objection, withdrawal and
complaint workflows: - requestor; - request type; - verification
status; - status; - received_at; - due_at; - resolved_at; - resolution
code; - audit reference.

## 11. ISP partner domain (`partner`)

### 11.1 `partner.isp_partners`

  -----------------------------------------------------------------------
  Column                  Type                    Constraints
  ----------------------- ----------------------- -----------------------
  id                      uuid                    PK

  organization_id         uuid                    unique FK
                                                  app.organizations

  partner_code            text                    unique

  application_status      text                    draft, submitted,
                                                  under_review,
                                                  changes_required,
                                                  approved, rejected,
                                                  suspended, terminated

  operational_status      text                    onboarding, active,
                                                  paused, suspended,
                                                  inactive

  primary_contact         text                    protected

  support_contact         text                    protected

  approval_at             timestamptz             nullable

  approved_by             uuid                    FK profiles nullable

  risk_tier               text                    nullable

  created_at / updated_at timestamptz             required
  -----------------------------------------------------------------------

### 11.2 `partner.isp_partner_documents`

Private legal and compliance evidence, with expiry dates and reviewer
history.

### 11.3 `partner.isp_coverage_zones`

-   `id`
-   `isp_partner_id`
-   `coverage_type` (polygon, administrative_area, address_check)
-   `area_codes` JSONB or normalized geography relation
-   `coverage_geometry` geography/multipolygon if PostGIS
-   `verification_status`
-   `verified_at`
-   `source`
-   `valid_until`
-   `capacity_notes`
-   `created_at`, `updated_at`

Coverage is indicative until address-level confirmation. Do not promise
service from an unverified polygon alone.

### 11.4 `partner.isp_packages`

-   `id`
-   `isp_partner_id`
-   `package_code`
-   `name`
-   `download_speed_mbps`
-   `upload_speed_mbps`
-   `monthly_price numeric(18,2)`
-   `installation_fee numeric(18,2)`
-   `contract_term_months`
-   `fair_usage_policy`
-   `availability_status`
-   `valid_from`, `valid_until`
-   `verified_by_platform`
-   `created_at`, `updated_at`

Use immutable package snapshots on offers/acceptance so later package
edits do not rewrite history.

### 11.5 `partner.isp_contracts`

-   partner ID;
-   contract number;
-   scope;
-   start/end;
-   commercial terms reference;
-   SLA reference;
-   data processing agreement reference;
-   status;
-   signed document path;
-   approval audit.

## 12. Dispatch and assignment domain (`dispatch`)

### 12.1 `dispatch.isp_assignments`

  -----------------------------------------------------------------------
  Column                  Type                    Constraints
  ----------------------- ----------------------- -----------------------
  id                      uuid                    PK

  campaign_id             uuid                    FK campaign.campaigns

  isp_partner_id          uuid                    FK partner.isp_partners

  assignment_type         text                    mosque_service,
                                                  household_leads, mixed

  allocation_mode         text                    single_isp, multi_isp

  status                  text                    draft, approved,
                                                  active, paused,
                                                  completed, revoked,
                                                  expired

  purpose_code            text                    required

  due_at                  timestamptz             nullable

  assigned_by             uuid                    FK profiles

  approved_by             uuid                    FK profiles

  created_at / updated_at timestamptz             required
  -----------------------------------------------------------------------

### 12.2 `dispatch.assignment_leads`

-   `id`
-   `assignment_id`
-   `interest_form_id`
-   `scope_status`
-   `assigned_at`
-   `released_at`
-   unique active assignment policy per lead, unless explicitly approved
    multi-provider workflow.

### 12.3 `dispatch.assignment_field_policies`

Defines the minimum data fields exposed to ISP by job type. Use
server-side allowlist; never trust client field list.

### 12.4 `dispatch.service_jobs`

Represents an operational task: - `id` - `assignment_id` - `job_type`
(coverage_check, customer_contact, home_installation,
mosque_installation, repair) - `resource_reference` - `status` -
`priority` - `scheduled_at` - `due_at` - `completed_at` - `created_at`,
`updated_at`

### 12.5 `dispatch.job_events`

Append-only status/evidence events with actor, source, event type,
reason and timestamp.

### 12.6 `dispatch.job_evidence`

Storage object metadata, checksum, MIME, scan status, uploader, review
status. File bytes stay in private Storage.

## 13. Mosque internet service domain (`service`)

### 13.1 `service.mosque_wifi_services`

  ------------------------------------------------------------------------------
  Column                      Type                    Constraints
  --------------------------- ----------------------- --------------------------
  id                          uuid                    PK

  mosque_id                   uuid                    FK mosque.mosques

  campaign_id                 uuid                    FK campaign.campaigns

  isp_partner_id              uuid                    FK partner.isp_partners

  assignment_id               uuid                    FK
                                                      dispatch.isp_assignments

  sponsorship_allocation_id   uuid                    nullable FK
                                                      sponsor.allocations

  service_status              text                    pending_funding,
                                                      contracted, scheduled,
                                                      installed,
                                                      activation_pending,
                                                      active, renewal_due,
                                                      renewed, suspended,
                                                      expired

  package_snapshot            jsonb                   required

  contract_reference          text                    protected

  installed_at                timestamptz             nullable

  activated_at                timestamptz             nullable

  service_start_at            timestamptz             nullable

  service_end_at              timestamptz             nullable

  verified_by                 uuid                    FK profiles nullable

  created_at / updated_at     timestamptz             required
  ------------------------------------------------------------------------------

Constraint: when active, `activated_at`, `service_start_at`, and
`service_end_at` must be present and
`service_end_at > service_start_at`. A 12-month commitment is calculated
according to contract rules and calendar semantics, not blindly as 365
days if leap-year/month terms differ.

### 13.2 `service.service_events`

Append-only lifecycle events.

### 13.3 `service.outages`

-   service ID;
-   opened/closed timestamps;
-   severity;
-   description;
-   resolution;
-   SLA breach indicator;
-   source;
-   evidence reference.

### 13.4 `service.renewal_cases`

Tracks 90/60/30-day reminders, funding option, sponsor renewal, ISP
continuation and final decision.

## 14. Sponsorship domain (`sponsor`)

### 14.1 `sponsor.sponsors`

Organization profile, verification status, contact, contract owner and
risk status.

### 14.2 `sponsor.sponsorships`

-   sponsor ID;
-   program type;
-   agreement number;
-   committed amount;
-   currency;
-   start/end;
-   payment status;
-   restrictions;
-   agreement document reference;
-   status.

### 14.3 `sponsor.allocations`

-   sponsorship ID;
-   campaign ID or mosque service ID;
-   allocated amount;
-   purpose;
-   status;
-   allocated_by;
-   approved_by;
-   created_at.

Enforce that total active allocations do not exceed available funded
amount. Use transactional locking for concurrent allocation.

### 14.4 `sponsor.impact_reports`

Aggregate program outcomes, delivered service period, installation
evidence references and approved public metrics. Avoid exposing
household identities.

## 15. Advertising domain (`ads`)

### 15.1 `ads.advertisers`

Advertiser organization, verification, billing contact and status.

### 15.2 `ads.ad_campaigns`

-   advertiser ID;
-   campaign name;
-   objective;
-   status;
-   start/end;
-   budget;
-   currency;
-   region targeting (aggregate);
-   approval actor;
-   sponsored disclosure label.

### 15.3 `ads.creatives`

Storage path, media type, checksum, moderation state, landing URL
allowlist and metadata.

### 15.4 `ads.placements`

Placement key, page/context, format, dimensions, availability and
policy.

### 15.5 `ads.ad_campaign_placements`

Maps campaign to placement, schedule, frequency cap and region scope.

### 15.6 `ads.ad_events`

Impression/click events with bot filtering, deduplication keys and
minimal metadata. Avoid PII and sensitive profiling.

### 15.7 `ads.ad_invoices`

Billing and payment references; financial ledger remains in finance
schema.

## 16. Finance domain (`finance`)

### 16.1 `finance.commission_rules`

Contract reference, partner, event basis, rate/fixed amount, validity
dates, caps, reversal policy and approval.

### 16.2 `finance.commission_events`

One record per eligible activation event; unique external activation
reference and idempotency key.

### 16.3 `finance.invoices`

Invoice number, party, invoice type, due date, subtotal, tax, total,
currency and status.

### 16.4 `finance.settlements`

Partner, period, gross, adjustments, net, status, approved_by, paid_at,
payment reference.

### 16.5 `finance.ledger_accounts`

Chart of accounts or management ledger mapping.

### 16.6 `finance.ledger_entries`

Append-only double-entry ledger: - journal ID; - account ID; - debit; -
credit; - currency; - source type/source ID; - posting date; -
description; - reversal reference. Enforce debit/credit balance per
journal and currency.

Do not update posted entries. Use reversal and replacement journal.

### 16.7 `finance.payment_records`

Payment gateway or bank reference, amount, currency, status, provider
event ID and reconciliation metadata. Do not store full card/bank
credentials.

## 17. Support domain (`support`)

### 17.1 `support.tickets`

Requester, organization, category, priority, status, assigned team,
related campaign/service/job, created/updated.

### 17.2 `support.ticket_events`

Append-only comments/status changes. Redact PII from internal notes and
avoid exposing cross-tenant notes.

## 18. Audit domain (`audit`)

### 18.1 `audit.audit_events`

Append-only event record: - `id`; - `occurred_at`; -
`actor_profile_id`; - `actor_organization_id`; - `action`; -
`resource_type`; - `resource_id`; - `outcome`; - `reason_code`; -
`request_id`; - `ip_risk_metadata` (minimized); -
`user_agent_summary`; - `before_hash` / `after_hash` where useful; -
`metadata_redacted jsonb`.

Never store full PII values or secrets in audit metadata. Application
roles should not update/delete audit rows. Consider export to immutable
external log archive.

## 19. Integration and background processing (`integration`)

### 19.1 `integration.outbox_events`

-   id;
-   aggregate_type;
-   aggregate_id;
-   event_type;
-   payload_minimized JSONB;
-   occurred_at;
-   available_at;
-   attempts;
-   locked_until;
-   processed_at;
-   status;
-   last_error_code.

Payload should contain identifiers, not raw household details.

### 19.2 `integration.webhook_events`

Provider, external event ID, signature validation status, received time,
payload hash, redacted payload, processing status. Unique
`(provider, external_event_id)`.

### 19.3 `integration.provider_requests`

Correlation ID, provider, endpoint key (not secret URL),
request/response status, latency, retry count, redacted metadata.

## 20. Analytics domain (`analytics`)

Analytics must use approved aggregate data, materialized views or ETL
snapshots. Avoid direct unrestricted analyst access to PII tables.

Suggested aggregates: - campaign funnel by region; -
interest-to-activation conversion; - ISP job SLA; - mosque service
active/expired; - sponsor impact; - revenue and cost by cohort; - ad
delivery metrics.

Small-cell suppression and aggregation thresholds should prevent
re-identification in low-volume regions.

## 21. Entity relationship overview

``` mermaid
erDiagram
  PROFILES ||--o{ ORGANIZATION_MEMBERS : joins
  ORGANIZATIONS ||--o| MOSQUES : represents
  MOSQUES ||--o{ CAMPAIGNS : requests
  CAMPAIGNS ||--o{ INTEREST_FORMS : receives
  HOUSEHOLDS ||--o{ INTEREST_FORMS : submits
  PROFILES ||--o{ CONSENT_RECORDS : grants
  ISP_PARTNERS ||--o{ ISP_COVERAGE_ZONES : serves
  ISP_PARTNERS ||--o{ ISP_PACKAGES : offers
  CAMPAIGNS ||--o{ ISP_ASSIGNMENTS : dispatches
  ISP_PARTNERS ||--o{ ISP_ASSIGNMENTS : receives
  ISP_ASSIGNMENTS ||--o{ ASSIGNMENT_LEADS : contains
  INTEREST_FORMS ||--o{ ASSIGNMENT_LEADS : assigned
  ISP_ASSIGNMENTS ||--o{ SERVICE_JOBS : creates
  MOSQUES ||--o{ MOSQUE_WIFI_SERVICES : receives
  ISP_PARTNERS ||--o{ MOSQUE_WIFI_SERVICES : provides
  SPONSORS ||--o{ SPONSORSHIPS : funds
  SPONSORSHIPS ||--o{ SPONSOR_ALLOCATIONS : allocates
  ADVERTISERS ||--o{ AD_CAMPAIGNS : buys
  AD_CAMPAIGNS ||--o{ AD_CAMPAIGN_PLACEMENTS : uses
  ISP_PARTNERS ||--o{ COMMISSION_EVENTS : earns
  ORGANIZATIONS ||--o{ SUPPORT_TICKETS : raises
```

## 22. Constraints and indexes

Minimum index plan: - unique `mosque.slug`; - unique `campaign.slug`; -
index campaign `(status, published_at, collection_deadline)`; - index
interest `(campaign_id, status, submitted_at)`; - unique eligible
`(campaign_id, household_id)` per business policy; - index ISP
assignment `(isp_partner_id, status, due_at)`; - index service jobs
`(assignment_id, status, due_at)`; - index WiFi service
`(mosque_id, service_status, service_end_at)`; - index consent
`(profile_id, purpose_id, captured_at desc)`; - index access events
`(recipient_organization_id, occurred_at desc)`; - index audit
`(resource_type, resource_id, occurred_at desc)`; - unique webhook
`(provider, external_event_id)`; - unique idempotency keys per
actor/endpoint scope; - indexes on foreign keys and frequently filtered
fields.

Do not over-index. Validate with query plans and real pilot workload.

## 23. Row-Level Security and roles

### 23.1 Database roles

-   `migration_owner`: migration-only, tightly controlled.
-   `api_runtime`: backend runtime with minimum schema/table grants.
-   `worker_runtime`: worker-specific grants.
-   `analytics_reader`: aggregate-only read.
-   `support_reader`: narrowly scoped support access.
-   Supabase Auth roles as required by Supabase.

Avoid using `service_role` as a general application identity. If
unavoidable for specific Supabase Storage/Auth administration, isolate
the capability in a small server-only module and audit it.

### 23.2 RLS policy intent

-   Public can read only published campaign-safe fields.
-   Household user can read own profile/interests and privacy records.
-   Mosque member can read their mosque and campaign-safe operational
    records only.
-   ISP user can read assigned jobs and allowed fields only.
-   Sponsor user can read its own sponsorship and aggregate impact
    reports only.
-   Regional coordinator can access assigned region resources only.
-   Super Admin access is controlled through privileged backend
    authorization and audited.
-   No role can enumerate all household PII by default.

### 23.3 Critical note

FastAPI authorization remains authoritative. RLS is defense-in-depth,
not a substitute for application policy. If using backend database
connections that bypass RLS, the API must enforce all resource and field
scopes and the DB role must still have minimum grants.

## 24. Consent, privacy and retention matrix

  -----------------------------------------------------------------------------------
  Data class        Purpose                   Access               Retention
  ----------------- ------------------------- -------------------- ------------------
  Public mosque     Discovery                 Public approved      While published
  profile                                     fields               

  Household contact Follow-up on interest     Restricted platform  Defined schedule
                                              roles; assigned ISP  
                                              only where           
                                              authorized           

  Exact home        Coverage/install          Highly restricted    Delete/anonymize
  address                                                          when no longer
                                                                   needed

  Consent evidence  Accountability            Privacy/compliance   Legal retention
                                                                   schedule

  ISP legal         Partner verification      Compliance/admin     Contract/legal
  documents                                                        schedule

  Installation      Service verification      Assigned ISP +       Contract/service
  evidence                                    platform reviewers   schedule

  Finance records   Accounting                Finance roles        Applicable legal
                                                                   schedule

  Audit events      Security/accountability   Restricted           Defined immutable
                                                                   retention

  Ad analytics      Reporting                 Aggregate            Minimized schedule
  -----------------------------------------------------------------------------------

The exact retention period must be approved by legal/compliance before
production. Do not invent one universal duration.

## 25. Migration plan

Suggested migration sequence: 1. Extensions and shared types. 2. `app`
identity, organizations, roles and permissions. 3. `app.addresses` and
geography reference data. 4. `mosque` tables. 5. `campaign` tables and
state constraints. 6. `household` tables. 7. `privacy` consent and
access grants. 8. `partner` ISP registry, coverage and packages. 9.
`dispatch` assignments and jobs. 10. `service` mosque WiFi lifecycle.
11. `sponsor` sponsorship and allocation. 12. `ads` advertiser and
campaign management. 13. `finance` commission and ledger. 14. `support`
tickets. 15. `audit` and `integration` outbox/webhooks. 16. `analytics`
views/materializations. 17. RLS, grants, triggers, indexes and policy
tests.

Each migration must: - be additive/backward compatible where possible; -
include rollback/forward-fix plan; - run in CI against a clean
database; - include constraints and indexes; - include RLS policy
tests; - avoid production data mutation without approved change record.

## 26. Required database tests

-   FK integrity tests.
-   Unique and deduplication tests.
-   Campaign counter concurrency tests.
-   Consent version immutability tests.
-   ISP cross-tenant denial tests.
-   Assignment scope and expiry tests.
-   Data access grant revocation tests.
-   Mosque service activation invariant tests.
-   12-month service period calculation tests.
-   Commission idempotency and reversal tests.
-   Ledger balancing tests.
-   Sponsor allocation overcommit prevention tests.
-   Webhook replay and idempotency tests.
-   Audit append-only tests.
-   RLS allow/deny tests.
-   Privacy deletion/anonymization workflow tests.

## 27. Required database views (non-PII)

Examples: - `analytics.v_campaign_progress_public` -
`analytics.v_campaign_funnel_by_region` -
`analytics.v_isp_sla_summary` -
`analytics.v_mosque_wifi_service_status` -
`analytics.v_sponsor_impact_summary` -
`analytics.v_finance_campaign_summary`

Public progress view may expose only approved campaign title, public
mosque details, target, valid count and status. Never expose household
identities or addresses.

## 28. Final database decision

**Approved baseline v1.1:** normalized PostgreSQL domain model,
centralized platform governance, FastAPI-only business access,
assignment-scoped ISP records, consent and purpose records, immutable
audit and financial history, transactional outbox, private storage, and
aggregate-only analytics.

This is a logical schema baseline. Production deployment requires
concrete SQL migrations, RLS policy implementation, test evidence, legal
retention decisions, and security review. It does not imply that a
database has already been created or modified.
