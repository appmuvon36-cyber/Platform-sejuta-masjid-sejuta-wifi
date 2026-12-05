# Database ↔ API Mapping — 2026-12-05

| Domain | Supabase schema | Existing API | Gap |
|---|---|---|---|
| Identity/RBAC | app.profiles, organizations, organization_members, user_sessions, roles, permissions, role_assignments | /api/v1/auth/*, /api/v1/admin/roles/users/role-assignments | No first Auth user or DB login |
| Mosque | mosque.mosques, mosque_members, mosque_documents | /api/v1/mosques/*, /api/v1/mosque/*, /api/v1/admin/mosques/* | No operational records |
| Campaign | campaign.campaigns, campaign_events, campaign_media | /api/v1/campaigns/*, public catalog, admin decision | Full review/publish lifecycle incomplete |
| Household | household.households, interest_forms, contacts, status events | Public interest submit/status | Protected household CRUD/contact API absent |
| Privacy | privacy notices, consents, grants/events, DSR | /api/v1/privacy/notices/current | DSR and consent read/withdraw/resolve APIs absent |
| ISP | partner.isp_partners, documents, coverage_zones, packages, contracts | No /api/v1/isp/* | Application/profile/coverage APIs absent |
| Dispatch | dispatch.isp_assignments, service_jobs, job_events, job_evidence | No provider candidate/assignment/ISP job API | Allocation and job execution absent |
| Service | service.mosque_wifi_services, service_events, outages, renewals | No service lifecycle API | Activation/suspend/resume/renew absent |
| Sponsor | sponsor.sponsors, sponsorships, allocations, impact_reports | /api/v1/sponsor/*, /api/v1/admin/sponsorship/* | Real data/workflow unverified |
| Ads | ads.advertisers, ad_campaigns, creatives, placements, ad_events | /api/v1/admin/advertising/* and advertisements | Event delivery/billing unverified |
| Finance | finance.transactions, journals, ledger_entries, invoices, settlements | /api/v1/admin/finance/* | No real transactions |
| Support/notifications | support.tickets/events/articles; app notifications | /api/v1/support/*, /api/v1/notifications/* | No worker delivery |
| Audit | audit.audit_events | /api/v1/admin/audit-events | Live privileged workflow absent |
| Integration | integration.outbox_events, webhook_events | Partial integration/operations API | No outbox consumer |
| Analytics | analytics views/materializations | No /api/v1/reports/* | Report API absent |

All protected business data must flow typed API client → FastAPI → domain service → Supabase. Do not query protected business tables from the browser through PostgREST.
