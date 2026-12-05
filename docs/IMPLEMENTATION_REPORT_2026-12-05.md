# Implementation Report — 5 December 2026

## Scope and baseline evidence

Continuation on the existing main branch. No staging environment, production transaction, Supabase migration, or real upload/scan test was executed.

- Repository HEAD before this change: 7681d6e3bceac6d4466e28808930564df68adf24.
- Supabase project sanjpvhosguvctdktjdr reported ACTIVE_HEALTHY on PostgreSQL 17.12.
- Applied migration history ended at 20261205151615 (rate_limit_maintenance_function). The repository's 20261205170000_isp_private_storage.sql was not present in the applied history at audit time.
- Railway project 7e2f39d5-b396-4671-9f2d-4401bc97d8ea had @sejuta/api and @sejuta/web; no worker service was present.
- Existing ISP upload wrote directly to isp-documents. Approval required scan_status=clean, but no worker existed to produce that state.

## Implemented in this commit — Phase 01

- ISP uploads now target the private isp-document-quarantine bucket.
- Document metadata and isp.document.scan_requested outbox event are inserted in one transaction.
- Added a dedicated worker that claims only ISP document scan events.
- Worker validates MIME, size and SHA-256, scans through ClamAV INSTREAM, and promotes only clean objects to isp-documents.
- Infected and terminally failed objects remain private in quarantine.
- Worker uses smsw_worker / worker_runtime. Its migration grants scoped metadata read and scan/storage bookkeeping update only.
- Signed download lookup is restricted to clean documents in the final private bucket.
- Added scan timestamps, engine and terminal error metadata; updated API contract and AGENTS guidance.

## Files changed

- apps/api/app/core/storage.py
- apps/api/app/modules/partner/router.py
- apps/api/app/modules/partner/repository.py
- apps/api/app/workers/__init__.py
- apps/api/app/workers/isp_document_scanner.py
- infra/supabase/migrations/20261205180100_isp_document_scan_pipeline.sql
- AGENTS.md
- docs/API_CONTRACTS_v1.1.md
- apps/api/README.md

## Migration and deployment status

Migration is committed but not applied. Worker code is committed but not deployed. Railway has no worker service yet. Required worker secrets and a reachable ClamAV daemon must be provisioned before starting the worker. No destructive migration or data deletion was performed.

## Verification boundary

Read-only repository, branch, migration-history, schema metadata and Railway service inventory inspection completed. No live file upload, ClamAV scan, Storage promotion, RLS execution test, worker runtime test, staging test, or production test was run. Phase 01 remains IN_PROGRESS, not DONE_VERIFIED.

## Remaining requested phases

2. Structured ISP capacity, verified coverage, SLA/pricing evidence, expiry and conflict-of-interest disclosure/review.
3. Full assignment creation, acceptance/rejection, reassignment, evidence and verification lifecycle; verify tenant/PII projections.
4. Installation and activation verification plus the calendar-month 12-month service clock.
5. Consent withdrawal, household verification/deduplication, privacy request and retention lifecycle.
6. General durable outbox dispatcher, retry/backoff, dead-letter operations, recovery and monitoring beyond the document-specific worker.
7. Complete typed API integration for every existing portal.
8. Remove seed and local business state only after replacement references are mapped and integrated.
9. Regenerate and verify OpenAPI, typed schemas and full integration documentation.

## Next priority

Review the non-destructive migration, provision a private ClamAV endpoint and dedicated Railway worker service, then complete static validation and worker deployment readiness before proceeding to ISP capacity/SLA and conflict-of-interest evidence.


## Follow-up static hardening — c2ccff1f

- Corrected ClamAV `zINSTREAM` response framing: the worker now reads the null-terminated response rather than waiting for a newline.
- Bounded Storage response streaming to the 20 MiB upload limit, avoiding unbounded in-memory response reads.
- Restricted worker object paths to the exact ISP UUID object layout.
- Removed the unused `isp.document.uploaded` outbox event and made the document repository emit the single `isp.document.scan_requested` event in the same metadata transaction. This prevents orphan events and keeps scanning dispatch atomic.
- Removed a duplicate quarantine bucket constant.
- Static source review found that the applied runtime-role migration leaves `smsw_worker` as NOLOGIN while the scanner verifies it as its session login. Added a forward migration to enable the dedicated login; a password must still be provisioned out-of-band. No migration was applied.
- No real upload, ClamAV scan, worker execution, staging database, or production mutation was run.


## Architecture reconciliation

- Reused the canonical monorepo worker at `apps/worker`; removed the duplicate API-package scanner implementation.
- Aligned the ISP upload object prefix with the existing worker's quarantine/verified Storage key layout.
- Aligned the outbox event contract to `isp.document.scan_requested` and switched the worker to the event-scoped claim function so it does not lease unrelated integration events.
- Extended the canonical worker to persist scan start/completion, engine, error code and terminal failure state.
- Changed worker Storage downloads to bounded streaming under the configured document size limit.
- The worker service remains unprovisioned in Railway; no live scan or database migration was run.
