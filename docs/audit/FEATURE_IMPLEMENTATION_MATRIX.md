# Feature Implementation Matrix — 2026-12-05

No module is WORKING_VERIFIED because the production API is not connected to Supabase and operational tables are empty.

| Module | Evidence | Status |
|---|---|---|
| Public Portal | Pages and public catalog API exist; seed content remains; no published operational data | PARTIALLY_IMPLEMENTED |
| Mosque Management | UI and mosque/member/document/review API exist; 0 mosque records | PARTIALLY_IMPLEMENTED |
| Campaign Management | Create/read/admin decision API exists; full lifecycle incomplete; 0 campaigns | PARTIALLY_IMPLEMENTED |
| Household Interest | Public submission/status and encrypted schema exist; 0 submissions; protected CRUD incomplete | PARTIALLY_IMPLEMENTED |
| Privacy & Consent | Privacy notice API exists; DSR/consent lifecycle API absent | PARTIALLY_IMPLEMENTED |
| ISP Registry | UI/schema exist; no /api/v1/isp application/profile/coverage API | NOT_INTEGRATED |
| ISP Allocation & Jobs | Dispatch schema exists; no candidate/assignment/ISP job endpoints | NOT_IMPLEMENTED |
| Installation & WiFi Service | Service schema exists; no activation/lifecycle API | NOT_IMPLEMENTED |
| Sponsorship & CSR | Sponsor/admin APIs and schema exist; no real records; seed state remains | PARTIALLY_IMPLEMENTED |
| Advertising | Advertiser/creative/placement/ad APIs exist; no real records or event verification | PARTIALLY_IMPLEMENTED |
| Finance & Commission | Ledger schema and finance APIs exist; no transactions or live reconciliation | PARTIALLY_IMPLEMENTED |
| Super Admin | Broad admin UI and API routes exist; no Auth users or live workflows | PARTIALLY_IMPLEMENTED |
| Regional Operations | Region/queue APIs exist; static metrics remain; operational regions 0 | PARTIALLY_IMPLEMENTED |
| Notifications & Support | APIs/schema/UI exist; no tickets/events and no worker delivery | PARTIALLY_IMPLEMENTED |
| Analytics & Reporting | UI/reporting views exist; no /api/v1/reports API or operational data | NOT_INTEGRATED |

Accepted ADR 0003: household data remains platform-only; no household PII is disclosed to ISP. ISP work is limited to mosque service installation. Follow Roadmap phase order after Phase 00–02 gates.
