# PHASE 00–02 VERIFICATION REPORT
**Project:** Sejuta Masjid, Sejuta WiFi  
**Snapshot date:** 2026-12-05 UTC  
**Repository:** `appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi`  
**Branch:** `main`  
**Commit inspected:** `278bd32823d1b2558cd176ebc43db2893b836202`  
**Supabase project:** `sanjpvhosguvctdktjdr`  
**Railway project:** `7e2f39d5-b396-4671-9f2d-4401bc97d8ea`

> Status report berdasarkan bukti aktual yang dapat dibaca. Tidak ada migration produksi yang diaplikasikan, perubahan Railway staged yang di-commit, atau deployment baru yang dijalankan. Phase 03 tidak dimulai karena release gate 00–02 belum lulus.

## 1. Ringkasan status

| Fase | Status | Alasan utama |
|---|---|---|
| Phase 00 — Repository & Governance | `BLOCKED` | CI clean-checkout berhasil, tetapi branch protection dan required checks masih nonaktif; audit penuh seluruh workspace dan local fresh-clone belum dibuktikan. |
| Phase 01 — Database & Identity | `BLOCKED` | Supabase sehat dan 22 migrations tercatat, tetapi belum ada Auth user/profile/organization; login roles aplikasi belum ada; API Railway belum live dan koneksi runtime belum terbukti. |
| Phase 02 — Authorization & Audit | `BLOCKED` | Active organization context belum ada pada session/API/RLS; multi-membership grants belum dibatasi satu ISP per session; live runtime-role negative tests belum dapat dijalankan. |

**Phase 00–02 bukan `DONE_VERIFIED`. Phase 03 belum boleh dieksekusi.**

## 2. Dokumen canonical dan governance

Dokumen yang dibaca:
- `MASTER_PRD_v1.1.md`
- `SYSTEM_ARCHITECTURE_v1.1.md`
- `DATABASE_SCHEMA_v1.1.md`
- `API_CONTRACTS_v1.1.md`
- `RBAC_PERMISSION_MATRIX_v1.1.md`
- `IMPLEMENTATION_ROADMAP_v1.1.md`
- Repository `AGENTS.md`
- Repository `CONTRIBUTING.md`

Temuan governance:
- AGENTS menetapkan FastAPI sebagai satu-satunya business-data API untuk browser/mobile.
- Supabase Auth hanya untuk identitas; API memverifikasi token dan menurunkan actor/permission/scope di server.
- RBAC memakai deny-by-default, organization/resource/region/field/time scope dan approval strength.
- ISP hanya boleh mengakses pekerjaan aktif yang ditugaskan ke organisasinya, dengan field minimum.
- Migration production membutuhkan persetujuan eksplisit pemilik produk.
- PRD §10.5 dan Architecture §8.4 menetapkan target WCAG 2.2 AA. AGENTS sebelumnya menyebut WCAG 2.1 AA; pada commit tindak lanjut laporan ini, teks AGENTS diselaraskan ke WCAG 2.2 AA.

## 3. GitHub dan Phase 00

### Branch dan CI
- Branch `main` pada snapshot ini: `689f7a5f6dd464bfab8606ab2094f3aaab95871f`.
- CI run: [47509070137](https://github.com/appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi/actions/runs/47509070137) — `completed / success`.
- Web job: Bun install `--frozen-lockfile`, lint, typecheck, Next.js build dan production dependency audit — seluruh step berhasil.
- API job: uv install, Ruff lint, type check, pytest, migration/RLS integration tests pada disposable PostgreSQL — seluruh step berhasil.
- Secret scan: Gitleaks — berhasil.
- Clean checkout dilakukan oleh GitHub Actions checkout step. Ini membuktikan workflow CI dari checkout bersih, bukan bukti perintah lokal pada workstation.

### Branch protection
GitHub Branch API melaporkan:
- `protected: false`
- required status checks enforcement: `off`
- contexts/checks yang diwajibkan: kosong.

Ini blocker Phase 00. Pemeriksaan integrasi GitHub yang tersedia dalam sesi ini bersifat GET/read untuk branch protection/rulesets; tidak tersedia aksi connector untuk membuat/mengubah branch protection. Tidak ada klaim bahwa branch protection telah diaktifkan.

### Audit repository
- Recursive Git tree pada commit yang diperiksa berisi 695 entries.
- Root menggunakan Bun 1.4.4 workspace; FastAPI menggunakan Python 3.12+ dan uv.
- CI menjalankan lint/typecheck/build pada `@sejuta/web`, API Ruff/mypy/pytest, migration/RLS tests, Gitleaks.
- Belum ada bukti lint/typecheck/test individual untuk setiap workspace package atau clean local clone di workstation.
- Gitleaks CI pass berarti tidak ada temuan pada scan tersebut; bukan pernyataan bahwa seluruh risiko secret/config/dead-code sudah dieliminasi.
- Tidak dilakukan penghapusan mock atau refactor massal pada snapshot ini agar tidak merusak flow yang belum dapat diverifikasi end-to-end.

## 4. Supabase — bukti database aktual

### Identitas project
- Ref: `sanjpvhosguvctdktjdr`
- Nama: `SMSWifidb`
- Region: `ap-south-1`
- Status: `ACTIVE_HEALTHY`
- PostgreSQL: `17.12.0.002`

### Migration state
Supabase melaporkan 22 migration telah tercatat:
`20261205071610`, `20261205071643`, `20261205071739`, `20261205071807`, `20261205071845`, `20261205071923`, `20261205072045`, `20261205072250`, `20261205072426`, `20261205072520`, `20261205072553`, `20261205072557`, `20261205072843`, `20261205083001`, `20261205083002`, `20261205083003`, `20261205090001`, `20261205090002`, `20261205090003`, `20261205090004`, `20261205100005`, `20261205100006`.

Tidak ada migration yang diaplikasikan selama verifikasi ini.

### Data dan schema counts
- Tabel domain pada schema bisnis yang diperiksa: 81.
- RLS enabled: 81/81.
- FORCE ROW LEVEL SECURITY: 0/81.
- Auth users: 0.
- `app.profiles`: 0.
- `app.organizations`: 0.
- `app.organization_members`: 0.
- `app.user_sessions`: 0.
- Reference geography: 38 provinsi, 514 kota/kabupaten, 7.285 kecamatan, 83.762 desa/kelurahan.
- Operational regions: 0.
- Mosque records: 0; public mosque view rows: 0.
- Campaign records: 0; public campaign view rows: 0.

Artinya data wilayah referensi tersedia, tetapi direktori masjid/region operasional/campaign belum memiliki record nyata untuk dipublikasikan.

### Database roles
Role yang teramati:
- `api_runtime`, `worker_runtime`, `analytics_reader`: `NOLOGIN`, `NOBYPASSRLS`, `NOINHERIT`.
- `smsw_api`, `smsw_worker`: tidak ada.
- Login role khusus migrasi aplikasi: tidak terverifikasi/terlihat pada katalog role.
- `postgres`: login role dengan `BYPASSRLS`; tidak boleh dipakai sebagai API runtime.
- `service_role`: `BYPASSRLS`; tidak boleh dipakai sebagai API runtime.
- Role Supabase internal seperti `authenticator` dan `supabase_admin` bukan pengganti runtime aplikasi.

### Session schema
Kolom `app.user_sessions` saat ini: `session_id`, `profile_id`, `created_at`, `last_seen_at`, `user_agent_summary`, `ip_hash`, `mfa_verified_at`, `revoked_at`, `revoked_reason`.  
Kolom `active_organization_id` belum ada.

### Security Advisor
Temuan aktif:
1. INFO: `app.reference_counters` memiliki RLS enabled tanpa policy.
2. WARN: `public.rls_auto_enable()` adalah SECURITY DEFINER yang dapat dieksekusi oleh `anon`.
3. WARN: fungsi yang sama dapat dieksekusi oleh `authenticated`.

Referensi remediasi:
- [RLS enabled without policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
- [Anon can execute SECURITY DEFINER](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
- [Authenticated can execute SECURITY DEFINER](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)

### RLS policy review
- Seluruh 81 tabel domain yang dihitung memiliki RLS enabled, tetapi tidak FORCE RLS. Runtime harus non-owner dan non-BYPASSRLS.
- Policy `dispatch.service_jobs` yang memiliki `WITH CHECK true` perlu ditinjau bersama column grants, trigger dan state machine.
- `mosque.mosque_members` memiliki policy SELECT dan ALL; permissive policy digabung dengan OR, sehingga kombinasi policy harus ditinjau.
- ISP helper scope saat ini masih perlu diikat ke active organization pada session.

## 5. FastAPI dan identity audit

Implementasi yang sudah ada:
- Supabase Auth client, JWT/JWKS verifier, issuer/audience/expiry validation.
- HttpOnly cookie session, CSRF dan Origin enforcement.
- Profile, organization membership, role assignment dan permission registry.
- MFA/step-up primitives.
- Audit repository dan denial audit.
- Security middleware, request validation, rate limiting, URL safety, idempotency dan database transaction context.

Blocker terkonfirmasi dari source:
- `Actor` belum memiliki active organization context.
- `resolve_actor()` mengambil seluruh active memberships dan membangun grants untuk semua membership aktif.
- Session DB belum menyimpan active organization.
- RBAC §8 mensyaratkan satu active ISP organization context per session.
- Akun/profil/organisasi belum ada di database sehingga tidak ada alur login nyata yang bisa diverifikasi end-to-end.

Perubahan active organization harus satu kesatuan: migration, session lifecycle, Actor, permission filtering, RLS helper, OpenAPI, typed client, audit dan regression tests. Organization ID dari request/JWT/header tidak boleh dipercaya tanpa membership dan organization status validation di server.

## 6. Railway — deployment evidence

### Project/environment
- Project ID: `7e2f39d5-b396-4671-9f2d-4401bc97d8ea`
- Display name: `loving-charisma`
- Environment: `production`
- Environment ID: `3f6dd28a-c51c-4b87-a204-a3e6dec921d1`

### API service
- Service: `@sejuta/api`
- ID: `d13a4c55-f1cf-42aa-aac1-f97bc7772486`
- State: `staged-create`, 13 staged config changes.
- Root directory: `/apps/api`; branch: `main`; Dockerfile: `Dockerfile`.
- Health path configured in staged config: `/api/v1/health/live`.
- Private endpoint `sejutaapi` is staged, not live.
- No deployment exists.
- Visible app variable names: none; no app DB/auth/secrets binding is evidenced.
- No live API logs, health or readiness result.

### Web service
- Service: `@sejuta/web`
- ID: `5fd70cab-3f02-4be4-813b-77aaab97683e`
- State: `live-with-staged-changes`.
- Pending staged change: `API_ORIGIN`; value redacted by OAuth connector and not treated as live.
- Latest actual deployment: `28dce8e9-f684-4cbf-875a-ad783a506885` — `FAILED`.
- Build logs prove Next build exited with code 1 because `API_ORIGIN is required`.
- Deployment associated with commit `689f7a5f6dd464bfab8606ab2094f3aaab95871f` was `SKIPPED`, not a successful production deployment.
- No public domain or healthy web deployment was observed.

**Railway runtime is not healthy/verified. No API-to-Supabase runtime transaction can be tested. Staged configuration was not committed and no deploy was triggered.**

## 7. Security regression matrix

| Test requirement | Evidence | Status |
|---|---|---|
| Invalid/expired token rejected | JWT verifier implementation and CI tests; no real Auth user/session | `READY_FOR_REVIEW` |
| Revoked membership rejected | Membership checks in code; live identity absent | `READY_FOR_REVIEW` |
| Organization spoofing/cross-org access denied | Session-bound context missing; multi-org actor grants remain | `BLOCKED` |
| Unauthorized permission denied | Explicit permission checks and denial audit exist; actual runtime login role absent | `READY_FOR_REVIEW` |
| ISP cannot read global household data | RLS policies exist; no live runtime-role negative test | `READY_FOR_REVIEW` |
| ISP cannot read other ISP assignment | Existing assignment policies/helpers; active org context missing | `BLOCKED` |
| ISP cannot self-assign/change provider | Policy/test harness exists; live role evidence absent | `READY_FOR_REVIEW` |
| Expired/revoked assignment denied | Expiry/suspension controls exist; live multi-tenant tests absent | `READY_FOR_REVIEW` |
| Unauthorized role elevation denied | RBAC/approval structures exist; live runtime proof absent | `READY_FOR_REVIEW` |
| Financial adjustment/export denied | RBAC and approval structures exist; complete live negative matrix absent | `READY_FOR_REVIEW` |
| Audit event recorded | Audit schema/repository and CI tests exist; live Auth workflow absent | `READY_FOR_REVIEW` |
| Authorized workflow succeeds | Disposable PostgreSQL CI suite passed; no production runtime | `READY_FOR_REVIEW` |

`READY_FOR_REVIEW` here means code/test infrastructure exists but is not production-verified. It is not equivalent to passing a live security test.

## 8. Remaining blockers

### P0 — Phase 00
1. Enable branch protection/ruleset for `main`; require the three CI checks and disallow force-push/deletion.
2. Ensure CI covers every relevant workspace package and all required checks are actually enforced.
3. Record a reproducible clean-clone command run outside the hosted CI as required by governance.
4. Finish repository-wide dead-code/import/config audit; Gitleaks success alone is not a full repository audit.

### P0 — Phase 01
1. Approve and prepare a dedicated login-role setup for API, worker, migration and reporting; runtime API must be NOINHERIT/NOBYPASSRLS with narrow grants.
2. Configure Railway secrets for API only through secret manager; never commit them or expose them through `NEXT_PUBLIC_*`.
3. Provision a real Auth user and profile, verify session creation/refresh/revocation and membership lifecycle.
4. Deploy API only after all required variables and DB role are configured; verify `/health/live`, readiness and an actual transaction using the API runtime login.
5. Configure `API_ORIGIN` to the verified private API origin, then rebuild/deploy web and verify runtime.

### P0 — Phase 02
1. Implement session-bound active organization context and safe organization switching.
2. Ensure ISP session has exactly one active ISP organization context; fail closed when context is absent or invalid.
3. Restrict API grants and database helper/RLS scopes to selected organization + active membership + assignment state/expiry.
4. Review `dispatch.service_jobs` permissive update policy and `mosque.mosque_members` policy combination.
5. Revoke unnecessary execute grants for `public.rls_auto_enable()`; resolve reference counter RLS intent.
6. Run positive/negative security matrix using actual dedicated login role and real Auth identities.

### Migration and production change gate
No migration was applied. `AGENTS.md` requires explicit product-owner approval before any production migration. The requested active organization change and Security Advisor fixes must first be implemented as reviewed timestamped migration(s), tested on disposable PostgreSQL, then explicitly approved before applying to the Supabase production project.

## 9. Release decision and next sequence

- Phase 00: `BLOCKED`
- Phase 01: `BLOCKED`
- Phase 02: `BLOCKED`
- Phase 03: `NOT_STARTED` until all three previous phases are `DONE_VERIFIED`.

Order:
1. Branch protection + full CI/repository audit.
2. Real Supabase login roles, Auth identity/profile and API runtime deployment.
3. Session-bound organization context across API/database/RLS/OpenAPI/client.
4. Live runtime-role positive/negative tests and audit proof.
5. Re-verify GitHub, Supabase and Railway.
6. Only after acceptance gates pass, execute Phase 03.

## 10. Verification limitations

- GitHub status and branch protection were read from GitHub API; this connector exposes GET for branch protection/rulesets and no write action for branch protection configuration.
- Supabase was inspected read-only. No production migration, user creation or database role creation was performed.
- Railway staged config, deployment history and failed build logs were inspected. No staged patch was applied and no deployment was triggered.
- No secret values were read, copied or reproduced.
- Local workstation commands were not run in this session.


## 11. Refresh verifikasi terakhir — 2026-12-05  (commit `278bd32823d1b2558cd176ebc43db2893b836202`)

Pemeriksaan ulang setelah snapshot laporan sebelumnya:

- GitHub `main` masih menunjuk ke `278bd32823d1b2558cd176ebc43db2893b836202`.
- Workflow CI run [47509531743](https://github.com/appmuvon36-cyber/Platform-sejuta-masjid-sejuta-wifi/actions/runs/47509531743) untuk commit ini berstatus `completed / success`.
- Job `Web (lint, typecheck, build, audit)`: seluruh step berhasil.
- Job `API (ruff, mypy, pytest)`: seluruh step berhasil, termasuk migration/RLS integration tests pada disposable PostgreSQL.
- Job `Secret scan (gitleaks)`: berhasil.
- Pembacaan endpoint branch-protection pada refresh ini ditolak GitHub integration dengan HTTP 403 (`Resource not accessible by integration`). Tidak ada aksi tulis branch protection yang tersedia pada konektor. Status terakhir yang dapat dibuktikan dalam snapshot sebelumnya tetap `protected: false`; perubahan status tidak diasumsikan.
- Supabase project tetap `ACTIVE_HEALTHY`; daftar migration masih 22 versi yang tercatat di atas. Security Advisor terbaru masih menampilkan INFO untuk `app.reference_counters` tanpa policy dan WARN untuk `public.rls_auto_enable()` yang dapat dieksekusi oleh `anon` serta `authenticated`.
- Railway environment masih memiliki staged patch `c0fc802d-f85e-41e4-a51e-133c1b74021f` dengan 13 perubahan. `@sejuta/api` masih `staged-create` dan belum memiliki deployment; `@sejuta/web` masih offline dengan deployment terakhir `FAILED`. Patch belum di-commit dan tidak ada deployment baru.
- Tidak ada migration produksi, role database, akun Auth, secret Railway, atau deployment yang dibuat dalam refresh ini.

**Keputusan gate tidak berubah:** Phase 00, 01, dan 02 tetap `BLOCKED`; Phase 03 tetap `NOT_STARTED`.
