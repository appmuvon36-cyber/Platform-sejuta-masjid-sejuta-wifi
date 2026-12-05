# Integration Test Report — 2026-12-05

Latest verified CI: run 47522117980, commit 5676f7bc32d1abd4b1bc3a4b38d3d3710230c905, SUCCESS.

| Job | Result |
|---|---|
| Web lint/typecheck/build/dependency audit | SUCCESS |
| API Ruff/mypy/pytest | SUCCESS |
| Supabase migration and RLS integration tests | SUCCESS |
| Gitleaks | SUCCESS |

Inventory: 25 API Python test files, 4 Supabase SQL test files. Database runbook reports 167 SQL assertions across P0 workflow/RLS, P1 sponsorship/finance/support and content/media. CI uses disposable PostgreSQL and Supabase local stubs; fixtures are isolated from production.

Recent fixes:
- b963a7a: align ISP context fixture capabilities.
- 56cee5e: add PUBLIC EXECUTE revocation migration and test.
- 44442eb: add Supabase event-trigger function and service_role test stub.
- 5676f7b: correct stub function-body quoting. Latest CI passed.

Production tests remain blocked: no Auth users/profiles, smsw_api remains NOLOGIN, Railway SMSW_DATABASE_URL absent, API deployment failed, no live DB transaction, no live cross-ISP RLS tests, no business rows, no worker/outbox consumer.

CI success proves source and disposable database tests pass; it does not prove production API health or end-to-end business readiness. Overall integration remains BLOCKED.


## Browser/PWA coverage gap
No Playwright/Cypress/browser E2E suite or service-worker implementation was found. The manifest and 192/512/maskable icons exist, but offline caching, install prompt behavior and push notification lifecycle have not been verified.
