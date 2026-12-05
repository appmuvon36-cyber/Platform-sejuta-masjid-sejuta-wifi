# Frontend ↔ Backend Mapping — 2026-12-05

142 Next.js page routes span public, mosque, campaign, household, ISP partner, sponsor, finance, admin, geo and support portals. Typed API client derives from OpenAPI (164 paths / 194 operations).

| UI group | API mapping | Status |
|---|---|---|
| Public /direktori, /kampanye, /masjid, /daftar-minat | /api/v1/public/*, mosque and campaign catalog | Partial; operational data empty |
| /mosque/* | /api/v1/mosques/*, /api/v1/mosque/*, admin review | Partial; AppContext seed remains |
| /campaign/* | /api/v1/campaigns/*, /api/v1/admin/campaigns/* | Partial; full lifecycle incomplete |
| Household /akun | Public interest submit/status; protected household API absent | Not integrated end-to-end |
| ISP /partner/* | No /api/v1/isp/* routes | Not integrated |
| Sponsor /sponsor/* | /api/v1/sponsor/*, /api/v1/admin/sponsorship/* | Partial; seed state remains |
| Finance /finance/* | /api/v1/admin/finance/* | Partial; static context remains |
| Super Admin /admin/* | /api/v1/admin/* | Partial; some static metrics/context |
| Regional /geo/* | /api/v1/admin/regions/* and operations queues | Partial; report API absent |
| Support /support/* | /api/v1/support/*, /api/v1/notifications/* | Partial; worker delivery absent |

AppContext still imports lib/data/seed.ts and lib/data/portalsSeed.ts and keeps business state in memory. AGENTS.md also lists hardcoded metrics, Math.random IDs, sample installation evidence and picsum patterns. Remove these only alongside real typed API integration, correct loading/error/empty states and tests. Preserve existing UI/design tokens.
