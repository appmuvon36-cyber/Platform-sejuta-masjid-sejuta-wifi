# RBAC_PERMISSION_MATRIX_v1.1
## Sejuta Masjid, Sejuta WiFi
**Status:** Governance and engineering baseline  
**Version:** 1.1

---

## 1. Purpose and authorization model

This matrix defines role boundaries for platform operations. It must be implemented in FastAPI policy services and reinforced by database protections where applicable. UI visibility is not a security boundary.

Use a layered model:

1. **RBAC:** what capability a role may perform.
2. **Organization scope:** which organization(s) the actor belongs to.
3. **Resource scope:** which mosque, campaign, region, household interest, ISP, job, service or agreement the actor may access.
4. **Field scope:** which properties may be read or changed.
5. **Purpose and time:** why and for how long access is granted.
6. **Workflow state:** whether the requested action is valid now.
7. **Approval strength:** step-up authentication and/or independent approval.

Default is deny. A role grant never implies unrestricted access to every resource.

---

## 2. Role catalogue

| Role | Primary responsibility | Scope |
|---|---|---|
| `public_visitor` | Browse public information and submit household interest | Public published data; own submission receipt |
| `household_user` | Manage own profile and privacy requests where authenticated | Own subject data |
| `mosque_admin` | Manage mosque profile, members and campaign participation | Own mosque only |
| `mosque_operator` | Assist campaign operations and view permitted aggregates | Own mosque, restricted actions |
| `isp_applicant` | Submit and track partner application | Own application only |
| `isp_admin` | Manage approved ISP organization profile and staff | Own ISP organization |
| `isp_operator` | Execute jobs assigned to own ISP | Explicitly assigned, active jobs only |
| `regional_operator` | Coordinate regional operations | Assigned region; no default global PII access |
| `campaign_operator` | Review, approve, publish and manage campaigns | Assigned campaigns/regions |
| `partner_operator` | Review ISP applications and partner eligibility | ISP registry; no household-wide access |
| `allocation_operator` | Select provider and create/reassign assignments | Eligible campaigns/areas; minimum data |
| `service_operator` | Manage service lifecycle after assignment | Authorized service records |
| `privacy_officer` | Handle privacy requests, access reviews and disclosures | Privacy case scope; controlled PII |
| `support_operator` | Resolve support tickets | Assigned tickets and minimum context |
| `advertising_operator` | Manage advertising inventory and campaigns | Advertising domain |
| `sponsorship_operator` | Manage sponsorship opportunities and agreements | Sponsorship domain |
| `finance_operator` | Reconcile transactions and prepare financial reports | Finance domain |
| `finance_approver` | Independently approve sensitive financial changes | Approval queue only |
| `security_admin` | Security configuration, sessions and incident response | Security domain |
| `identity_admin` | Manage users, memberships and role assignment requests | Identity domain |
| `auditor` | Read audit evidence and compliance reports | Read-only audit scope |
| `platform_admin` | Cross-domain operational administration only through explicit grants | Explicitly granted domain scopes; no implicit bypass |

Avoid an all-powerful `super_admin` grant. If a product UI labels a user “Super Admin”, the backend must still resolve explicit domain permissions and approval requirements.

---

## 3. Permission naming convention

Use stable permission keys in the form:

`<domain>.<resource>.<action>`

Examples:
- `campaign.review`
- `campaign.publish`
- `household_interest.read_scoped`
- `household_interest.export`
- `isp_partner.approve`
- `job.assignment.create`
- `job.assigned.read`
- `service.activate`
- `finance.ledger_adjustment.approve`
- `privacy.request.resolve`
- `audit_event.read`

Avoid generic permissions such as `admin.all`, `data.access`, or `superuser`.

---

## 4. Role-to-capability matrix

Legend: **F** = full within assigned scope; **R** = read; **C** = create; **U** = update; **A** = approve; **X** = execute; **—** = denied. “Scoped” means additional resource and field policies apply.

| Capability / role | Mosque Admin | Regional Operator | Campaign Operator | Partner Operator | Allocation Operator | ISP Admin | ISP Operator | Privacy Officer | Finance Operator | Finance Approver | Auditor |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Own organization profile | U | — | — | — | — | U | — | — | — | — | — |
| Mosque profile in scope | R/U | R/U scoped | R/U scoped | — | R | — | — | — | — | — | R |
| Campaign create/request | C | C scoped | C | — | — | — | — | — | — | — | R |
| Campaign review | — | R scoped | A | — | R | — | — | — | — | — | R |
| Campaign publish/pause/close | — | limited by grant | X | — | — | — | — | — | — | — | R |
| Household identifiable record | — by default | — by default | minimum when justified | — | minimum for allocation | — | assigned-job projection only | F case-based | — | — | controlled audit metadata |
| Household aggregate metrics | R own mosque | R region | R assigned | — | R assigned | — | — | R | — | — | R |
| ISP application review | — | — | — | A | R | own only | — | — | — | — | R |
| ISP partner approval/suspension | — | — | — | A | — | — | — | — | — | — | R |
| Provider selection | — | — | — | — | X/A per policy | — | — | — | — | — | R |
| Job assignment/reassignment | — | — | — | — | X | — | — | — | — | — | R |
| Assigned job execution | — | — | — | — | — | R own jobs | X own assigned jobs | — | — | — | R |
| Service activation verification | — | — | — | — | — | — | submit evidence only | — | — | — | R |
| Service activation | — | — | — | — | — | — | — | — | — | — | R |
| Privacy request resolution | — | — | — | — | — | — | — | A/X | — | — | R |
| Sponsorship management | — | — | — | — | — | — | — | — | — | — | R |
| Advertising management | — | — | — | — | — | — | — | — | — | — | R |
| Finance read/reconcile | — | — | — | — | — | — | — | — | F | R approval context | R |
| Ledger adjustment request | — | — | — | — | — | — | — | — | C | — | R |
| Ledger adjustment approval | — | — | — | — | — | — | — | — | — | A | R |
| Audit event read | — | limited | limited | — | limited | — | own job events only | privacy cases | finance scope | approval scope | F |
| Role assignment | — | — | — | — | — | own ISP staff request only | — | — | — | — | R |

This matrix is a role baseline, not a substitute for resource-level policies. Each permission must be granted explicitly and tested.

---

## 5. Resource-scope rules

| Resource | Allowed scope rule |
|---|---|
| Mosque | Mosque membership or explicit platform/regional grant |
| Campaign | Own mosque or explicitly assigned campaign/region |
| Household interest | Own subject, privacy case, or narrowly authorized operational purpose; no general browsing |
| ISP partner | Own ISP organization for partner users; registry scope for partner reviewers |
| Job/work order | ISP sees only jobs assigned to its organization and still active |
| Service | Platform service scope; mosque receives status-only projection; ISP access is job-bound |
| Sponsorship | Assigned sponsorship portfolio |
| Advertisement | Assigned advertising portfolio |
| Financial transaction | Finance scope and permitted legal entity/account |
| Audit event | Domain and case scope; sensitive payloads separately protected |
| Export | Explicit export grant, approved purpose, step-up, expiration and audit |

Regional scope does not automatically grant household-level access. A regional operator should normally work from aggregate dashboards and operational queues.

---

## 6. Field-level access policy

### 6.1 Household interest fields

| Field group | Public | Household subject | Mosque Admin | Regional Operator | Allocation Operator | Assigned ISP | Privacy Officer |
|---|---|---|---|---|---|---|---|
| Public reference/status | R own reference | R own | aggregate only | aggregate only | R scoped | R assigned job reference | R case-based |
| Name | — | R own | — | — | only if required by approved allocation workflow | R only while assigned and necessary | R case-based |
| Phone | — | R own/masked as appropriate | — | — | masked by default; reveal only for approved purpose | R while assigned and active | R case-based |
| Full address | — | R own | — by default | — by default | coarse location by default; exact address only at assignment stage | R while assigned and active | R case-based |
| Exact coordinates | — | R own if collected | — | — | restricted; reveal only if necessary | only if necessary for assigned installation | R case-based |
| Consent/notice evidence | — | R own | no raw evidence; status only if needed | — | status/eligibility only | provider-contact permission status only | F case-based |
| Privacy notes/case notes | — | own request status only | — | — | — | — | F case-based |
| Internal risk/fraud flags | — | — | — | — | only decision outcome if necessary | — | authorized case-based |
| Marketing preferences | — | R/U own | — | — | — | — | R case-based |

Field policy requirements:
- Build distinct response DTOs for public, household, mosque, regional, allocation, ISP and privacy views.
- Do not serialize database models directly.
- Mask phone numbers in list views and reveal only when a specific workflow requires it.
- ISP access must expire automatically on completion, cancellation, reassignment, partner suspension or configured expiry.
- Any reveal of exact household contact/location must create an access audit event with purpose and job ID.
- No household export for mosque or ISP roles.

### 6.2 ISP profile and job fields

| Field | ISP Admin | ISP Operator | Platform Partner Operator | Allocation Operator |
|---|---|---|---|---|
| ISP legal name and public profile | R/U own | R own | R | R |
| Legal/tax documents | upload/read own authorized | — | R case-based | — |
| Approval status/reason | R own | limited status | R/U | R |
| Service areas | propose/update own | R own | R/review | R |
| Internal risk notes | — | — | R restricted | decision flag only |
| Assigned job ID/status | R own jobs | R assigned jobs | R operational metadata | R |
| Household name/contact/address | — | R only on assigned active job | — by default | minimum required |
| Other ISP jobs | — | — | partner registry metadata only | R scoped |
| Sponsor/finance/ledger details | — | — | — | — |

### 6.3 Financial and sponsorship fields

- ISP users: no finance ledger, sponsor agreement value, platform revenue, household payment data, or advertiser billing data.
- Mosque users: may see their own campaign/service benefit status and any expressly disclosed support allocation; no platform-wide finance.
- Finance operators: financial records only; household identity hidden unless necessary for reconciliation and separately authorized.
- Finance approvers: see adjustment evidence required for approval, not unrestricted finance administration.
- Auditors: read-only evidence, with sensitive payloads masked unless specifically approved.

---

## 7. Super Admin separation of duties

Sensitive domains should be split into permissions and approval workflows.

| Sensitive operation | Initiator | Independent approver | Required controls |
|---|---|---|---|
| Bulk household export | Privacy/data operator | Privacy lead or designated data governance approver | Step-up, purpose, filters, expiry, watermark, audit |
| Household data disclosure to ISP outside assigned job | No routine path | Privacy/legal approval and documented exception | Default denied; minimum fields; time-limited |
| Change bank/payment destination | Finance operator | Independent finance approver | Step-up, out-of-band verification, cooling-off where appropriate |
| Ledger adjustment | Finance operator | Finance approver | Append-only adjustment, evidence, dual approval |
| Role elevation/platform privilege | Identity admin | Security admin or second authorized approver | Step-up, expiry, reason, audit |
| Delete/anonymize personal data | Privacy officer | Independent privacy/legal approver when required | Retention check, legal hold, downstream propagation |
| ISP partner suspension/reinstatement | Partner operator | Second operator for high-impact cases | Reason, evidence, step-up |
| Provider allocation override | Allocation operator | Campaign/service governance approver | Reason code, conflict-of-interest check, audit |
| Production configuration/security policy change | Security/config operator | Independent approver | Review, versioning, rollback plan |
| Audit log access to sensitive payloads | Auditor/security role | Data governance approver if payload unmasked | Purpose, time limit, audit |

> Diubah oleh ADR 0010 (2026-12-11): pembuat boleh menyetujui pekerjaannya sendiri, termasuk permintaan role; permission, step-up MFA dan audit log tetap berlaku.

No user may approve their own request. Emergency break-glass access must be time-limited, alert security, require a reason, and undergo retrospective review.

---

## 8. ISP isolation model

1. Every ISP actor belongs to exactly one active ISP organization context per session.
2. Job queries are constrained server-side by `assigned_isp_id = actor.isp_id`, job state, and access expiry.
3. Job detail is returned through a dedicated ISP projection, never a generic household endpoint.
4. ISP cannot submit an assignment, change `assigned_isp_id`, search all households, or enumerate campaign participants.
5. ISP cannot see other provider candidates, internal allocation notes, sponsor data, advertising, platform finance, or global analytics.
6. ISP can submit evidence and status transitions only from the allowed transition list.
7. Completion submission does not equal completion verification or service activation.
8. Reassignment/suspension immediately invalidates access to affected job data.
9. Storage evidence is scoped to job ID, uploader, content type, malware scan state and retention policy.
10. All reads of contact/location fields and all evidence downloads are audited.

---

## 9. Database and API enforcement

- FastAPI policy service is the primary authorization decision point.
- Database constraints and RLS provide defense in depth, not an alternative business API.
- Use separate database roles for migrations, runtime API, background worker and read-only reporting.
- Runtime API must not use service-role credentials in browser/mobile clients.
- RLS policies must deny by default and be tested using actual role claims and organization scope.
- Avoid broad `USING (true)` policies for application tables.
- Ensure background workers use explicit service identities and emit actor/system attribution.
- Use explicit DTO field allow-lists and mutation schemas.
- Every privileged denial and sensitive data access should be logged at an appropriate security level without logging the underlying PII.

---

## 10. Required authorization test matrix

| Test | Expected result |
|---|---|
| Anonymous user reads private household endpoint | `401` |
| Mosque A admin reads Mosque B campaign | `403` or concealed `404` |
| ISP A lists jobs assigned to ISP B | Empty scoped result or denied; never ISP B data |
| ISP reads an unassigned job by guessed UUID | `404`/`403`, no data leakage |
| ISP reads assigned job after expiry | Denied |
| ISP reads household record through generic endpoint | Denied |
| ISP attempts to create or self-assign a job | Denied |
| ISP attempts to change assignment ISP ID | `403`/validation rejection |
| Mosque admin requests household phone list | Denied |
| Regional operator requests exact household address without purpose | Denied |
| Allocation operator reads exact address before allocation stage | Denied unless explicitly justified |
| Household subject reads another subject's request | Denied |
| Finance operator approves own ledger adjustment | Denied |
| Finance approver edits source transaction | Denied |
| User grants themselves platform role | Denied |
| Export without step-up/purpose/approval | `428`/`403` |
| Service activation before independent verification | Domain conflict |
| Suspended ISP accesses existing job | Denied immediately |
| Audit log is modified/deleted through application API | No mutation route; denied |
| User attempts access after membership revocation | Denied immediately or after bounded token/session invalidation |

---

## 11. Operational governance

- Review privileged roles quarterly and on staff exit/role change.
- Use just-in-time grants for exceptional access.
- Set expiry on temporary grants and ISP job access.
- Notify security on role elevation, export, disclosure, financial change, break-glass and repeated denied access.
- Retain audit evidence under an approved schedule with tamper-resistant storage.
- Review data-sharing agreements and privacy notices before enabling ISP contact access.
- Have Indonesian privacy/legal counsel validate the final controller/processor roles, consent language, retention and disclosure rules before production.

---

## 12. Definition of Done

RBAC is not complete until:
- every endpoint has an explicit permission and scope policy;
- every sensitive response has a field-level projection;
- every mutation validates workflow state;
- ISP isolation tests pass against the real database policies;
- role grants and revocations are audited;
- step-up and dual approval are enforced server-side;
- no UI-only permission checks are relied upon;
- privacy and security review signs off on household and ISP data flows.
