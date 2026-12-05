# Workflow Integration Matrix — 2026-12-05

| Workflow | Existing evidence | Status |
|---|---|---|
| Mosque registration → verification → approval → membership | UI and registration/review routes; no real records | PARTIALLY_IMPLEMENTED |
| Campaign draft → review → approval → publication | UI, create/read/admin decision; full transitions incomplete | PARTIALLY_IMPLEMENTED |
| Household form → validation → dedupe → consent → tracking | Public form/API and encrypted DB function; no submissions | PARTIALLY_IMPLEMENTED |
| Platform operator household contact | Role/database functions exist; complete API flow unverified | PARTIALLY_IMPLEMENTED |
| ISP application → due diligence → coverage | UI/schema only; ISP API absent | NOT_IMPLEMENTED |
| Campaign target → provider selection → assignment | Dispatch schema/UI; candidate/assignment API absent | NOT_IMPLEMENTED |
| ISP job accept → schedule → evidence → verification | Job schema/UI; /isp/jobs API absent | NOT_IMPLEMENTED |
| Mosque installation → independent verification → 12-month term | Service schema/UI; lifecycle API absent | NOT_IMPLEMENTED |
| Sponsorship agreement → funding → allocation → impact | Sponsor/admin APIs and schema; no records | PARTIALLY_IMPLEMENTED |
| Ad review → publish → events → billing | Ad APIs/schema; no live events | PARTIALLY_IMPLEMENTED |
| Invoice → payment → journal → settlement | Finance APIs/ledger schema; no real transactions | PARTIALLY_IMPLEMENTED |
| Notifications and support | APIs/schema/UI; no worker or events | PARTIALLY_IMPLEMENTED |
| Privacy request → decision → anonymization/retention | DSR schema/functions; API lifecycle absent | NOT_INTEGRATED |
| Analytics/reporting | UI/views; report API absent | NOT_INTEGRATED |

Per ADR 0003 household information remains platform-only; ISP allocation applies to mosque service installation. A workflow is DONE_VERIFIED only after real API transaction, database state change, authorization test, event propagation and E2E verification.
