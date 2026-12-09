# API_CONTRACTS_v1.1
## Sejuta Masjid, Sejuta WiFi
**Status:** Engineering baseline  
**Version:** 1.1  
**API style:** REST/JSON over HTTPS; FastAPI is the authoritative application and access layer.


> **Superseding decision — ADR 0003 (accepted 2026-12-05):** household contact, address, interest and consent data are platform-only. No household PII or household-interest lead is disclosed to an ISP. ISP assignments/jobs are limited to mosque service installation. This decision supersedes the earlier provider-contact consent example and any household lead projection in this contract.

---

## 1. Purpose and contract rules

This document defines the first implementation contract for the FastAPI platform. It complements `MASTER_PRD_v1.1.md`, `SYSTEM_ARCHITECTURE_v1.1.md`, and `DATABASE_SCHEMA_v1.1.md`. If an implementation detail conflicts with the strategic rules in the Master PRD, the Master PRD governs and this contract must be revised before implementation.

### 1.1 Non-negotiable rules

1. All client application data access goes through FastAPI. Browser/mobile clients must not query business tables directly through Supabase/PostgREST.
2. Supabase Auth may be used for identity authentication. FastAPI validates the access token and derives the actor, organization memberships, roles, permissions, and scopes.
3. Supabase PostgreSQL is the system of record. FastAPI owns business validation, authorization, state transitions, and audit events.
4. ISP users can access only explicitly assigned work orders and the minimum fields required to execute those jobs. No global household search, campaign control, cross-ISP visibility, self-assignment, or bulk customer export.
5. Household interest submission is not a donation, purchase, ISP subscription, or guaranteed installation.
6. A mosque campaign target is 20 valid household interest submissions unless an authorized platform configuration changes it. Reaching the target does not itself activate free WiFi.
7. The 12-month free WiFi period begins only at verified service activation after provider selection, agreement/funding, installation, and activation verification.
8. Every privileged mutation is authorized server-side and recorded in an immutable audit trail.
9. Sensitive actions require step-up authentication and, where configured, dual approval.
10. Responses must not expose internal database identifiers, secrets, private notes, or fields outside the actor's purpose and scope.

### 1.2 API conventions

- Base path: `/api/v1`
- Content type: `application/json; charset=utf-8`
- Time: ISO 8601 UTC timestamps; date-only fields use `YYYY-MM-DD`.
- IDs: opaque UUID strings.
- Pagination: cursor-based (`limit`, `cursor`, `next_cursor`); default 25, maximum 100.
- Sorting: explicit allow-listed `sort` and `order`; never accept raw SQL/order expressions.
- Idempotency: required for externally retried create/financial/assignment/activation commands using `Idempotency-Key`.
- Correlation: accept or generate `X-Request-ID`; return it on every response.
- Versioning: breaking changes require a new major API version or an explicit migration plan.
- No sensitive data in URLs, query strings, logs, or analytics events.

### 1.3 Standard success envelope

```json
{
  "data": {},
  "meta": {
    "request_id": "uuid",
    "timestamp": "2026-12-03T00:00:00Z"
  }
}
```

For collections:

```json
{
  "data": [],
  "meta": {
    "request_id": "uuid",
    "timestamp": "2026-12-03T00:00:00Z",
    "pagination": {
      "limit": 25,
      "next_cursor": null
    }
  }
}
```

### 1.4 Standard error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "One or more fields are invalid.",
    "details": [
      {
        "field": "phone",
        "reason": "INVALID_FORMAT"
      }
    ],
    "request_id": "uuid"
  }
}
```

Do not return stack traces, SQL errors, internal hostnames, tokens, or policy internals.

---

## 2. Authentication, identity and authorization

### 2.1 Authentication endpoints

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/auth/session` | Exchange/validate supported identity token and establish app session context | Public with valid identity token |
| POST | `/auth/session/refresh` | Refresh application session where supported | Authenticated |
| DELETE | `/auth/session` | Revoke application session | Authenticated |
| GET | `/auth/me` | Current actor profile, memberships and effective capabilities | Authenticated |
| GET | `/auth/step-up/challenge` | Initiate step-up challenge | Authenticated, eligible roles |
| POST | `/auth/step-up/verify` | Verify step-up challenge | Authenticated |
| GET | `/auth/sessions` | List own active sessions | Authenticated |
| DELETE | `/auth/sessions/{session_id}` | Revoke own session | Owner or authorized security admin |

Supabase Auth remains the identity provider. Do not create a second password store in application tables.

### 2.2 Authorization evaluation

For every request, evaluate:

- authenticated actor and active account status;
- organization membership and membership status;
- role and permission grants;
- resource ownership/relationship;
- campaign, mosque, region, and assigned-job scope;
- field-level projection policy;
- current workflow state and allowed transition;
- purpose and expiry of temporary access;
- step-up/dual-approval requirements.

Authorization must be deny-by-default. Hiding a UI button is not authorization.

### 2.3 Capability response

`GET /auth/me` returns effective capabilities for UI adaptation, not as a replacement for server-side checks.

Example:

```json
{
  "data": {
    "actor": {
      "id": "uuid",
      "display_name": "Example User",
      "status": "active"
    },
    "memberships": [
      {
        "organization_id": "uuid",
        "organization_type": "mosque",
        "role": "mosque_admin",
        "status": "active"
      }
    ],
    "capabilities": [
      "campaign.read",
      "household_interest.create",
      "household_interest.read_scoped"
    ]
  }
}
```

---

## 3. Public portal and discovery

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/public/platform` | Public platform information and active configuration safe for publication | Public |
| GET | `/public/regions` | Published region list | Public |
| GET | `/public/mosques` | Search/list publicly visible participating mosques | Public |
| GET | `/public/mosques/{mosque_id}` | Public mosque profile | Public |
| GET | `/public/campaigns` | List published campaigns | Public |
| GET | `/public/campaigns/{campaign_id}` | Campaign details, progress aggregates and eligibility explanation | Public |
| GET | `/public/campaigns/{campaign_id}/faq` | Public campaign FAQ | Public |
| POST | `/public/campaigns/{campaign_id}/household-interests` | Submit household interest form | Public, abuse-protected |
| GET | `/public/household-interests/{public_reference}` | Limited submission receipt/status | Public with unguessable reference and verification |

Public campaign progress must use aggregate counts only. Never expose household names, addresses, phone numbers, or identifiable submission records.

### 3.1 Household interest submission

Request:

```json
{
  "household_name": "Example Household",
  "phone": "+6281234567890",
  "address": {
    "province_id": "uuid",
    "city_id": "uuid",
    "district": "Example District",
    "village": "Example Village",
    "address_line": "Street and number",
    "postal_code": "12345",
    "latitude": -6.5,
    "longitude": 106.8
  },
  "connectivity_need": "home_internet",
  "preferred_contact_channel": "whatsapp",
  "privacy_notice_version": "2026-12",
  "consents": {
    "platform_processing": true,
    "program_updates": false
  },
  "campaign_terms_acknowledged": true
}
```

Response:

```json
{
  "data": {
    "public_reference": "HIF-opaque-random",
    "status": "submitted",
    "message": "Your interest has been recorded. This is not an internet subscription or installation guarantee."
  }
}
```

Validation:
- campaign must be published and accepting submissions;
- phone normalization and duplicate/rate-limit checks;
- consent and notice version must be captured;
- anti-bot/risk checks;
- location must be within campaign eligibility area;
- duplicate submissions must be handled by a documented deduplication policy, not silently merged without audit;
- precise coordinates are optional unless operationally justified and separately disclosed.

---

## 4. Mosque organization and campaign operations

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/mosque/me` | Current mosque organization context | Mosque member |
| GET | `/mosques/{mosque_id}` | Mosque operational profile | Scoped mosque member / platform admin |
| PATCH | `/mosques/{mosque_id}` | Update permitted mosque profile fields | Mosque admin, scoped |
| GET | `/mosques/{mosque_id}/members` | List mosque members | Mosque admin / platform admin |
| POST | `/mosques/{mosque_id}/member-invitations` | Invite mosque operator | Mosque admin |
| PATCH | `/mosques/{mosque_id}/members/{member_id}` | Change permitted membership attributes | Mosque admin / platform admin |
| GET | `/mosques/{mosque_id}/campaigns` | List mosque campaigns | Mosque member, scoped |
| POST | `/mosques/{mosque_id}/campaigns` | Request campaign creation | Mosque admin; approval may be required |
| GET | `/campaigns/{campaign_id}` | Campaign operational detail | Authorized scoped actor |
| PATCH | `/campaigns/{campaign_id}` | Edit allowed draft fields | Campaign manager / platform admin |
| POST | `/campaigns/{campaign_id}/submit-review` | Submit campaign for review | Mosque admin |
| POST | `/campaigns/{campaign_id}/approve` | Approve campaign | Platform campaign reviewer |
| POST | `/campaigns/{campaign_id}/publish` | Publish campaign | Platform campaign operator |
| POST | `/campaigns/{campaign_id}/pause` | Pause campaign | Authorized platform operator |
| POST | `/campaigns/{campaign_id}/close` | Close campaign | Authorized platform operator |
| GET | `/campaigns/{campaign_id}/progress` | Aggregate progress and target state | Scoped; public-safe projection available separately |

Campaign state transitions must be explicit and enforced in the service layer. Suggested lifecycle:

`draft → submitted → under_review → approved → published → target_reached → provider_selection → agreement_pending → installation_pending → activation_verification → active → renewal_due → renewed/expired`

Exceptional states: `rejected`, `paused`, `cancelled`, `suspended`. A target-reached event is not equivalent to `active`.

---

## 5. Household interest and privacy operations

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/household-interests` | List records within authorized scope | Platform privacy/operations roles only; ISP and mosque roles are prohibited |
| GET | `/household-interests/{interest_id}` | Read authorized record projection | Purpose- and scope-limited |
| PATCH | `/household-interests/{interest_id}` | Correct permitted fields with provenance | Authorized privacy/operations role |
| POST | `/household-interests/{interest_id}/verify` | Verify submission/contact | Platform household operator/privacy role; ISP is not an assignee |
| POST | `/household-interests/{interest_id}/withdraw` | Record withdrawal request | Household via verified channel / privacy operator |
| POST | `/privacy/requests` | Submit data subject request | Public/authenticated subject |
| GET | `/privacy/requests/{request_id}` | Track own privacy request | Verified requester / privacy team |
| POST | `/privacy/requests/{request_id}/resolve` | Resolve request with evidence | Privacy officer |
| GET | `/privacy/notices/current` | Current privacy notice | Public |
| GET | `/privacy/consents/me` | Own consent record | Authenticated subject |
| POST | `/privacy/consents/{consent_id}/withdraw` | Withdraw optional consent | Verified subject |

A consent withdrawal must trigger a policy evaluation for downstream processing and provider access. Do not promise deletion where legal retention or legitimate operational records must be retained; record the decision and rationale.

---

## 6. ISP partner registry and onboarding

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/isp/applications` | Submit ISP partner application | Public applicant |
| GET | `/isp/applications/{application_id}` | Read own application status | Applicant |
| PATCH | `/isp/applications/{application_id}` | Update application before decision | Applicant |
| POST | `/isp/applications/{application_id}/submit` | Submit application | Applicant |
| GET | `/admin/isp/applications` | Review queue | Platform partner reviewer |
| POST | `/admin/isp/applications/{application_id}/approve` | Approve partner | Platform partner reviewer |
| POST | `/admin/isp/applications/{application_id}/reject` | Reject with reason | Platform partner reviewer |
| GET | `/isp/profile` | Own partner profile | ISP member |
| PATCH | `/isp/profile` | Update permitted partner profile fields | ISP partner admin |
| GET | `/isp/service-areas` | Own service areas | ISP member |
| PUT | `/isp/service-areas` | Replace own submitted service-area proposal | ISP partner admin; approval required |
| GET | `/admin/isp/partners` | Search approved partners | Platform partner operator |
| GET | `/admin/isp/partners/{isp_id}` | Partner detail | Platform partner operator |
| POST | `/admin/isp/partners/{isp_id}/suspend` | Suspend partner | Authorized platform operator; step-up |
| POST | `/admin/isp/partners/{isp_id}/reinstate` | Reinstate partner | Authorized platform operator; step-up |

ISP registration does not grant access to household records or work orders. Partner approval and operational assignment are separate controls.

### 6.1 Implemented onboarding and document API details

The initial application submission requires an authenticated Supabase session. The API creates the ISP organization through `app.register_organization`, creates its `partner.isp_partners` record, and grants the submitting profile the `isp_applicant` organization membership. It does not create an ISP operational account or activate the partner.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/isp/applications` | List the current actor's own ISP applications | Authenticated applicant/member |
| POST | `/isp/applications` | Create an ISP application in draft state | Authenticated applicant |
| POST | `/isp/applications/{application_id}/submit` | Submit draft/changes-required application | Own ISP applicant; idempotent |
| GET | `/admin/isp/applications` | Review queue | `isp_partner.review` |
| POST | `/admin/isp/applications/{application_id}/start-review` | Move submitted application into review | `isp_partner.review`; idempotent |
| POST | `/admin/isp/applications/{application_id}/approve` | Approve partner after independent document review | `isp_partner.approve`; step-up MFA |
| POST | `/admin/isp/applications/{application_id}/reject` | Reject with reason | `isp_partner.approve`; step-up MFA |
| GET | `/admin/isp/partners/{partner_id}/documents` | Read document metadata | Own ISP applicant or document reviewer |
| POST | `/admin/isp/partners/{partner_id}/documents` | Upload legal document bytes and metadata | Own ISP applicant; rate-limited |
| POST | `/admin/isp/partners/{partner_id}/documents/{document_id}/download` | Issue a 120-second signed URL | Own ISP applicant or document reviewer; clean scan only |
| POST | `/admin/isp/partners/{partner_id}/documents/{document_id}/review` | Approve/reject/expire document | `isp_partner.document.review`; step-up MFA; idempotent |

The three required submission categories are deed of establishment, business license, and telecom license. The API validates bounded request size, declared MIME type against file signatures, filename, and SHA-256. New bytes are written only to the private `isp-document-quarantine` bucket. Metadata insertion and the `isp.document.uploaded` outbox event are committed in the same database transaction.

The dedicated `apps/worker` process claims outbox events with a database lease, reads the quarantined object through server-only Storage credentials, rechecks size/MIME/checksum, and submits the bytes to ClamAV using INSTREAM. Only a clean result is copied to the private `isp-documents` bucket; the quarantine copy is then removed and metadata is updated to the verified object path. Infected files remain quarantined. Scanner or Storage failures retry through the durable outbox and eventually dead-letter; no failure is treated as a clean scan.

The API issues a signed download URL only when metadata is `scan_status = clean` and the object is in `isp-documents`. Browser clients never receive Storage credentials. The uploader cannot review their own document. Partner approval remains separate from operational activation and does not grant job assignments.

**Provisioning gate:** migration `20261205170000_isp_private_storage.sql` is committed but not applied. The dedicated `smsw_worker` login remains NOLOGIN until provisioned, and the worker requires a private ClamAV endpoint plus worker-only Railway secrets. Until these dependencies are configured, documents stay in quarantine and ISP approval remains fail-closed.


---

### 6.1 ISP document upload and scan lifecycle

ISP legal/compliance documents are uploaded to the private quarantine bucket. The API records a pending scan and enqueues isp.document.scan_requested in the same database transaction as document metadata. The worker verifies the stored SHA-256 and scans the bytes with the configured ClamAV daemon. Only a clean result is promoted to the private isp-documents bucket. Infected and terminally failed documents remain quarantined and cannot be downloaded or reviewed. Download links are issued only for documents with scan_status=clean and final-bucket storage metadata. The worker has no document-review or household-data permission.

## 7. Provider selection, allocation and assigned jobs

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/admin/provider-candidates` | Eligible provider candidates for a campaign/area | Platform allocation role |
| POST | `/admin/campaigns/{campaign_id}/provider-selection` | Record provider selection and rationale | Platform allocation role; step-up |
| POST | `/admin/campaigns/{campaign_id}/assignments` | Create scoped assignment/work order | Platform allocation role |
| GET | `/isp/jobs` | List jobs assigned to current ISP | ISP member; assigned scope only |
| GET | `/isp/jobs/{job_id}` | Read assigned job projection | Assigned ISP only |
| POST | `/isp/jobs/{job_id}/accept` | Accept assigned job | Assigned ISP |
| POST | `/isp/jobs/{job_id}/decline` | Decline with reason | Assigned ISP |
| POST | `/isp/jobs/{job_id}/schedule` | Propose/confirm schedule | Assigned ISP |
| POST | `/isp/jobs/{job_id}/status` | Submit allowed job status transition | Assigned ISP |
| POST | `/isp/jobs/{job_id}/installation-evidence` | Upload installation evidence metadata | Assigned ISP |
| POST | `/isp/jobs/{job_id}/completion` | Submit completion for verification | Assigned ISP |
| POST | `/admin/jobs/{job_id}/verify-completion` | Verify or reject completion | Platform operations verifier |
| POST | `/admin/jobs/{job_id}/reassign` | Reassign job | Platform allocation role; step-up |
| POST | `/admin/jobs/{job_id}/cancel` | Cancel assignment | Platform operations role |

### 7.1 ISP response projection

ISP job responses must be purpose-limited. Example:

```json
{
  "data": {
    "job_id": "uuid",
    "job_reference": "JOB-2026-0001",
    "campaign_reference": "CMP-2026-0001",
    "service_location": {
      "recipient_name": "Example Household",
      "contact_phone": "+6281234567890",
      "address": "Minimum address needed for installation",
      "service_notes": null
    },
    "service_requirements": {
      "service_type": "home_internet",
      "requested_capacity": null
    },
    "status": "assigned",
    "access_expires_at": "2026-12-10T00:00:00Z"
  }
}
```

Never include other households, unrelated campaign submissions, internal privacy notes, donation/sponsor details, financial ledgers, or another ISP's jobs. Field projection must be enforced in the API service, not merely in frontend code. Access expires on completion, cancellation, reassignment, partner suspension, or explicit expiry.

---

### 7.2 Candidate eligibility evidence and fail-closed selection

The candidate read endpoint evaluates live, verified coverage; approved/active ISP partner status; platform-verified available packages; active contract; structured capacity; contract SLA thresholds and recent verified SLA evidence; and campaign-specific conflict-of-interest disclosure.

The additive migration `20261205180000_isp_evidence_governance.sql` introduces:
- `partner.isp_capacity_records`: zone-scoped installation capacity, period, lead time, and supporting approved document.
- `partner.isp_sla_metrics`: uptime, p95 response/restoration times, job compliance, evidence document, and validity.
- Contract-level SLA thresholds (no default thresholds are invented).
- `partner.isp_conflict_disclosures`: campaign-specific disclosure and independent review state.
- Explicit role permissions for ISP submission and platform verification/review.

The candidate query compares measured SLA metrics with the actual contract thresholds and computes active installation load through an aggregate-only SECURITY DEFINER counter. Allocation operators do not receive job-row access through this counter. A candidate remains ineligible when required evidence is missing, expired, unverified, over capacity, below contractual SLA, or has a pending/found/recused conflict.

The migration and evidence model are committed but not applied. Capacity/SLA/disclosure write and review API endpoints and their portal forms remain to be implemented before these evidence records can be populated through the product. No automated ranking or assignment is enabled.


---

### 7.3 Initial assigned ISP job API scope

The initial ISP job portal exposes only `mosque_installation` jobs belonging to the actor's active operational ISP organization, while the assignment and job access windows are valid. The projection contains mosque installation metadata only; it does not expose household leads, household contact details, address data, or another ISP's jobs.

Implemented execution transitions are accept, decline, schedule, and start work. Database transition guards remain authoritative and all commands are idempotent. Completion submission and evidence review remain blocked until the private evidence storage and malware-scanning worker lifecycle is operational; the API must not mark completion from an unscanned upload.

## 8. Installation, service lifecycle and free WiFi activation

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/services/{service_id}` | Read authorized service projection | Scoped platform/mosque/ISP as policy allows |
| POST | `/admin/services` | Create service record after approved workflow | Platform operations |
| POST | `/isp/jobs/{job_id}/activation-evidence` | Submit activation proof | Assigned ISP |
| POST | `/admin/services/{service_id}/verify-activation` | Verify service activation | Platform verifier; separate from submitting ISP |
| POST | `/admin/services/{service_id}/activate` | Activate service and start 12-month clock | Authorized platform service operator after verification |
| POST | `/admin/services/{service_id}/suspend` | Suspend service with reason | Platform service operator |
| POST | `/admin/services/{service_id}/resume` | Resume service | Platform service operator |
| POST | `/admin/services/{service_id}/terminate` | Terminate service | Platform service operator; step-up |
| GET | `/mosques/{mosque_id}/service-status` | Mosque-safe service status | Mosque admin |
| GET | `/admin/services/{service_id}/lifecycle` | Full lifecycle history | Platform service/audit role |

Activation preconditions:
- campaign target reached and validated;
- provider selected and partner active;
- required agreement/funding recorded;
- installation evidence submitted;
- activation evidence independently verified;
- service start/end dates calculated from verified activation timestamp;
- audit event and notification emitted.

The system must not set the 12-month start date from campaign target completion, provider selection, or installation scheduling.

---

## 9. Sponsorship, advertising and finance

### 9.1 Sponsorship

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/public/sponsors` | Published sponsor acknowledgements | Public |
| POST | `/sponsor/applications` | Submit sponsor inquiry | Public |
| GET | `/admin/sponsorship/opportunities` | Manage sponsorship opportunities | Platform sponsorship role |
| POST | `/admin/sponsorship/agreements` | Record approved sponsorship agreement | Platform sponsorship role |
| GET | `/admin/sponsorship/agreements/{agreement_id}` | Read agreement metadata | Scoped platform role |
| POST | `/admin/sponsorship/agreements/{agreement_id}/activate` | Activate agreement after checks | Platform sponsorship role; approval policy |

### 9.2 Advertising

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/public/advertisements` | Retrieve eligible published placements | Public |
| GET | `/admin/advertisements` | List campaigns/placements | Platform advertising role |
| POST | `/admin/advertisements` | Create ad campaign | Platform advertising role |
| PATCH | `/admin/advertisements/{ad_id}` | Update draft | Platform advertising role |
| POST | `/admin/advertisements/{ad_id}/submit-review` | Submit ad for review | Advertiser/platform role |
| POST | `/admin/advertisements/{ad_id}/approve` | Approve ad | Platform reviewer |
| POST | `/admin/advertisements/{ad_id}/publish` | Publish ad | Platform advertising operator |
| POST | `/admin/advertisements/{ad_id}/pause` | Pause ad | Platform advertising operator |

Ad targeting must not use household personal data unless a separately reviewed lawful basis, notice, and consent/permission model explicitly permits it. Default targeting is contextual/geographic at aggregate level.

### 9.3 Finance and ledger

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/admin/finance/summary` | Aggregated financial overview | Finance role |
| GET | `/admin/finance/transactions` | Search finance transactions | Finance role, scoped |
| GET | `/admin/finance/transactions/{transaction_id}` | Transaction detail | Finance role |
| POST | `/admin/finance/transactions/{transaction_id}/reconcile` | Reconcile transaction | Finance role |
| POST | `/admin/finance/ledger-adjustments` | Request adjustment | Finance role; dual approval |
| POST | `/admin/finance/ledger-adjustments/{adjustment_id}/approve` | Approve adjustment | Independent approver |
| GET | `/admin/finance/reports` | Finance reports | Finance/reporting role |
| POST | `/admin/finance/exports` | Generate controlled export | Finance role; step-up, purpose, expiry |

Ledger entries are append-only. Corrections use reversal/adjustment records; never overwrite historical ledger entries. ISP roles receive no finance endpoints.

---

## 10. Super Admin, governance and operations

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/admin/dashboard` | Operational overview | Admin role, permission-filtered |
| GET | `/admin/users` | Search users with limited projections | Identity admin |
| GET | `/admin/users/{user_id}` | User detail | Identity admin, field-limited |
| PATCH | `/admin/users/{user_id}/status` | Suspend/reactivate account | Identity admin; step-up |
| GET | `/admin/roles` | Role catalogue | Access governance |
| POST | `/admin/role-assignments` | Grant role within policy | Access governance; step-up |
| DELETE | `/admin/role-assignments/{assignment_id}` | Revoke role | Access governance; step-up |
| GET | `/admin/audit-events` | Search audit events | Auditor/security role |
| GET | `/admin/audit-events/{event_id}` | Audit event detail | Auditor/security role |
| GET | `/admin/configuration` | Read configuration | Configuration role |
| PATCH | `/admin/configuration/{key}` | Change allow-listed configuration | Configuration role; approval |
| GET | `/admin/regions` | Region management | Regional/platform role |
| POST | `/admin/regions` | Create region | Platform configuration role |
| PATCH | `/admin/regions/{region_id}` | Update region | Platform configuration role |
| GET | `/admin/operations/queues` | Operational queues | Scoped operations role |
| POST | `/admin/exports` | Controlled export request | Explicit export permission; step-up; approval where required |

Do not create a single unrestricted “super admin” permission that bypasses audit and approval. Split duties across identity, campaign, partner, privacy, finance, advertising, service, and security responsibilities.

---

## 11. Notifications, support and reporting

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/notifications` | Current actor notifications | Authenticated |
| POST | `/notifications/{notification_id}/read` | Mark own notification read | Owner |
| GET | `/support/tickets` | List tickets within scope | Ticket participant / support role |
| POST | `/support/tickets` | Create support ticket | Authenticated/public limited |
| GET | `/support/tickets/{ticket_id}` | Ticket detail | Scoped |
| POST | `/support/tickets/{ticket_id}/messages` | Add message | Scoped |
| POST | `/support/tickets/{ticket_id}/assign` | Assign ticket | Support operator |
| POST | `/support/tickets/{ticket_id}/resolve` | Resolve ticket | Support operator |
| GET | `/reports/campaigns` | Campaign aggregate report | Reporting permission |
| GET | `/reports/regions` | Regional aggregate report | Regional reporting permission |
| GET | `/reports/services` | Service lifecycle report | Service reporting permission |

Reports must suppress or aggregate small groups where disclosure risk exists. Report export is a separately authorized action.

---

## 12. Webhooks and integration endpoints

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/webhooks/{provider}` | Receive allow-listed provider callbacks | Signature-verified integration |
| GET | `/admin/integrations` | Integration status | Integration operator |
| POST | `/admin/integrations/{integration_id}/rotate-secret` | Rotate webhook credential | Security/integration role; step-up |
| POST | `/admin/integrations/{integration_id}/replay-event` | Controlled replay | Integration operator; idempotent |

Webhook requirements:
- signature verification and timestamp/replay protection;
- provider-specific schema validation;
- idempotency by provider event ID;
- asynchronous processing via outbox/worker;
- no direct state transition based solely on untrusted callback fields;
- dead-letter queue and operator-visible failure reason.

---

## 13. Error codes and HTTP mapping

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST` | Malformed request |
| 401 | `UNAUTHENTICATED` | Missing, invalid, expired or revoked authentication |
| 403 | `FORBIDDEN` | Actor lacks permission/scope |
| 404 | `NOT_FOUND` | Resource absent or intentionally concealed |
| 409 | `CONFLICT` | State conflict, duplicate, or idempotency conflict |
| 410 | `ACCESS_EXPIRED` | Temporary job/resource access expired |
| 422 | `VALIDATION_ERROR` | Field or business-rule validation failed |
| 423 | `ACCOUNT_LOCKED` | Account or operation temporarily locked |
| 428 | `STEP_UP_REQUIRED` | Stronger authentication required |
| 429 | `RATE_LIMITED` | Rate limit exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |
| 502 | `UPSTREAM_ERROR` | Upstream provider failure |
| 503 | `SERVICE_UNAVAILABLE` | Temporarily unavailable |

Domain error examples:
- `CAMPAIGN_NOT_ACCEPTING_INTEREST`
- `CAMPAIGN_TARGET_NOT_VALIDATED`
- `ISP_NOT_APPROVED`
- `ISP_NOT_ELIGIBLE_FOR_AREA`
- `JOB_NOT_ASSIGNED_TO_ISP`
- `JOB_ASSIGNMENT_EXPIRED`
- `INVALID_STATE_TRANSITION`
- `CONSENT_REQUIRED`
- `PRIVACY_REQUEST_PENDING`
- `DUAL_APPROVAL_REQUIRED`
- `IDEMPOTENCY_KEY_REUSED`
- `ACTIVATION_EVIDENCE_REQUIRED`
- `ACTIVATION_NOT_VERIFIED`

---

## 14. Security, privacy and operational requirements

- Validate JWT issuer, audience, signature, expiry and key rotation.
- Use short-lived access tokens and secure refresh/session handling.
- Enforce object-level, organization-level, row-level and field-level authorization.
- Apply PII minimization and response DTO allow-lists.
- Encrypt data in transit and at rest; manage secrets outside source control.
- Rate-limit public form submission, login/session endpoints, search and exports.
- Require CSRF protection for cookie-based sessions and strict CORS allow-lists.
- Use content-type/size validation and malware scanning for uploaded evidence.
- Generate signed, short-lived Storage URLs only after authorization.
- Log access to household records, exports, role changes, financial operations and privacy requests.
- Never log raw access tokens, full household payloads, passwords, or sensitive documents.
- Retention and deletion follow approved retention schedule and legal review.
- API schemas and OpenAPI output must be version-controlled and tested for breaking changes.

## 15. Acceptance tests for API contracts

1. Unauthenticated requests to protected endpoints return `401`.
2. An ISP cannot enumerate household interests or another ISP's jobs.
3. An ISP cannot read a job before assignment, after expiry, after reassignment, or after partner suspension.
4. Mosque users cannot read other mosque records unless explicitly granted regional/platform scope.
5. Public progress endpoints expose aggregates only.
6. Household submission records the privacy notice version and consent state.
7. Campaign target completion cannot activate service or start the 12-month term.
8. Activation is rejected until evidence is submitted and independently verified.
9. Every privileged mutation creates an audit event with actor, action, target, timestamp, request ID and outcome.
10. Step-up and dual approval are enforced for configured sensitive actions.
11. Repeated idempotent requests do not duplicate submissions, assignments, ledger entries, or activation events.
12. Invalid workflow transitions return stable domain error codes.
13. Export generation is permissioned, purpose-recorded, time-limited and audited.
14. Webhook replay and duplicate provider events do not duplicate state changes.
15. OpenAPI schemas are checked against request/response contract tests.

---

## 16. Implementation note

This is a logical API contract, not a claim that endpoints already exist. Endpoint names and DTOs should be finalized alongside database migrations and frontend typed clients. Any endpoint exposing household data must receive a privacy and field-scope review before implementation.


## ADR 0003 implementation constraint

Any earlier ISP job response example containing household recipient_name, contact_phone, household address or
household interest references is superseded. ISP job payloads must contain only the minimum mosque service
installation information required for the assigned job. The database no longer provides household assignment
leads or ISP household grants. The public interest form must not submit provider_contact_if_assigned; only
platform_processing is required and program_updates remains optional.
