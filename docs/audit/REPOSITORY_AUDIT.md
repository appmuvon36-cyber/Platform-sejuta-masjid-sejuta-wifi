# Repository Audit — 2026-12-05

Snapshot: main @ 5676f7bc32d1abd4b1bc3a4b38d3d3710230c905.

## Inventory
- Recursive Git tree: 699 entries.
- Next.js page route files: 142.
- FastAPI router modules: 16.
- Generated OpenAPI: 164 paths / 194 HTTP operations.
- API Python test files: 25; Supabase SQL test files: 4.
- Versioned SQL migrations: 25.
- apps/worker: absent; Railway services: @sejuta/web and @sejuta/api.

The repository is an existing Bun workspace monorepo with Next.js 15 / React 19 PWA, FastAPI, shared packages, generated typed API client and Supabase migrations. AGENTS.md and CONTRIBUTING.md already exist; no duplicate governance file was created.

## Existing implementation
Public catalog, identity/session, mosque, campaign review, geography, sponsorship, advertising, finance, operations queues, audit, notifications, support, content and documents API modules exist. FastAPI centralizes business data access and uses psycopg transactions. RLS and SQL integration tests exist.

## Confirmed gaps
1. AppContext imports lib/data/seed.ts and lib/data/portalsSeed.ts; business state remains in React memory.
2. AGENTS.md inventories hardcoded metrics, Math.random IDs, sample installation evidence, static editorial/FAQ and picsum patterns.
3. ISP portal has no /api/v1/isp routes.
4. Provider selection, ISP assignment/jobs, service activation, privacy request lifecycle and report endpoints are absent from generated OpenAPI.
5. No worker application or Railway worker service exists despite outbox schema.
6. Supabase has no Auth users or operational business records.

No bulk dead-code/seed deletion was performed because replacement API flows must be implemented per module to avoid breaking existing UI. No local fresh-clone build was run. Branch protection cannot be inspected with the current GitHub integration (HTTP 403).


## PWA and browser QA
The web app has a Next.js manifest and all three referenced PWA icons exist. No service-worker/Workbox/Serwist registration or browser E2E suite (Playwright/Cypress) was found in the recursive tree. Install prompt, offline caching, push notifications and browser-level end-to-end behavior therefore remain unverified.
