# apps/api — FastAPI `/api/v1`

Lapisan aplikasi dan akses untuk Sejuta Masjid, Sejuta WiFi (API_CONTRACTS_v1.1,
RBAC_PERMISSION_MATRIX_v1.1). Supabase Auth adalah identity provider; Supabase
Postgres adalah system of record. Browser tidak pernah memegang token Supabase.

## Menjalankan

```bash
cd apps/api
cp .env.example .env        # isi nilai nyata; jangan commit
uv sync
uv run uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
```

`apps/web` mem-proxy `/api/v1/*` ke `API_ORIGIN` (mis. `http://localhost:8000`),
sehingga cookie sesi tetap first-party.

Prasyarat database: migrasi `infra/supabase/migrations` (tabel `app.profiles`,
`app.organizations`, `app.organization_members`, `app.roles`, `app.permissions`,
`app.role_permissions`, `app.role_assignments`, `app.user_sessions`,
`app.rate_limit_counters`, `audit.audit_events`) sudah diterapkan. Production
dan preview wajib memakai `SMSW_DATABASE_URL` dengan login `smsw_api`; setiap
transaksi mengaktifkan `api_runtime` melalui `SET LOCAL ROLE`. Identitas koneksi
diverifikasi sebelum query bisnis dijalankan. Lihat
`infra/supabase/runbooks/runtime-login-roles.md`.

Project Supabase harus memakai **JWT signing key asimetris** (ES256/RS256,
default project baru). Token HS256 ditolak.

## Endpoint fondasi

| Method | Path | Akses |
|---|---|---|
| POST | `/auth/session` | Publik (rate limit IP + akun, cek Origin) — login email + kata sandi |
| POST | `/auth/session/refresh` | Cookie refresh |
| DELETE | `/auth/session` | Terautentikasi — logout + cabut sesi |
| GET | `/auth/me` | Terautentikasi — aktor, keanggotaan, penugasan, kapabilitas, status MFA |
| GET | `/auth/sessions` | Sesi aktif milik sendiri |
| DELETE | `/auth/sessions/{session_id}` | Cabut sesi milik sendiri |
| GET | `/auth/step-up/challenge` | Level AAL dan faktor TOTP |
| POST | `/auth/step-up/challenge` | Buat challenge TOTP |
| POST | `/auth/step-up/verify` | Verifikasi kode → sesi `aal2` |
| POST | `/auth/mfa/factors` | Daftarkan TOTP (QR + secret) |
| GET | `/admin/roles` | `role.catalogue.read` |
| GET | `/admin/audit-events`, `/admin/audit-events/{id}` | `audit_event.read` (pembacaan ikut diaudit) |
| GET | `/health/live`, `/health/ready` | Probe (di luar rate limit) |
| POST | `/auth/accounts` | Publik (cek Origin, rate limit) — daftar akun; konfirmasi lewat email, tidak membocorkan email terdaftar |

## Endpoint Fase 03 (publik dan masjid)

| Method | Path | Akses |
|---|---|---|
| GET | `/public/geography/{provinces,cities,districts,villages}` | Publik — kode wilayah resmi Kemendagri |
| GET | `/public/regions` | Publik — wilayah operasional yang dipublikasikan |
| GET | `/public/platform` | Publik — angka agregat program |
| GET | `/public/mosques`, `/public/mosques/{id\|slug}` | Publik — hanya masjid terverifikasi & publik, cursor + rate limit |
| GET | `/public/campaigns`, `/public/campaigns/{id\|slug}` | Publik — kampanye terbit + progres agregat + area kelayakan |
| GET | `/privacy/notices/current` | Publik — pemberitahuan privasi `household_interest` + tujuan pemrosesan |
| POST | `/public/campaigns/{id}/household-interests` | Publik (cek Origin, rate limit IP + nomor) — minat warga, tanpa OTP |
| GET | `/public/household-interests/{HIF-…}` | Publik dengan referensi acak — status saja |
| POST | `/mosque/registrations` | Terautentikasi — organisasi `pending` + profil masjid `draft` |
| GET | `/mosque/me` | Keanggotaan masjid milik sendiri |
| GET/PATCH | `/mosques/{id}` | Anggota/`mosque.profile.update` (optimistic `version`) |
| POST | `/mosques/{id}/submit-verification` | `mosque.profile.update` |
| GET/POST/PATCH/DELETE | `/mosques/{id}/board-members[/{member_id}]` | Pengurus; tulis butuh `mosque.member.manage` |
| GET/POST | `/mosques/{id}/campaigns` | `campaign.read_own` / `campaign.request.create` |
| GET/PATCH | `/campaigns/{id}` | Pembaca berwenang; ubah hanya saat `draft`/`changes_required` |
| PUT | `/campaigns/{id}/eligibility-areas` | Sama dengan ubah kampanye |
| POST | `/campaigns/{id}/submit-review`, `/campaigns/{id}/cancel` | `campaign.request.create` |

Persetujuan/publikasi kampanye dan verifikasi masjid adalah aksi platform (modul admin).

**Data warga:** nama, nomor, dan alamat dienkripsi AES-256-GCM di API (kunci
`SMSW_HOUSEHOLD_ENCRYPTION_KEY`, versi `SMSW_HOUSEHOLD_KEY_VERSION`); nomor juga
di-HMAC (`SMSW_HOUSEHOLD_HMAC_SECRET`) untuk deduplikasi per kampanye. Nomor
hanya angka (8–15 digit), tanpa OTP. Titik peta wajib (dalam batas Indonesia).
Form minat baru terbuka setelah privacy officer menerbitkan notice
`household_interest` dan minimal satu tujuan `required_for_interest`.

`GET /auth/step-up/challenge` hanya membaca status; pembuatan challenge memakai
POST agar method GET tetap bebas efek samping.

## Kontrol keamanan

- **Autentikasi:** verifikasi JWT via JWKS (issuer, audience, exp/nbf, `sub`,
  `session_id`, `role=authenticated`), cache kunci dengan refresh terbatas.
- **Sesi:** cookie `__Secure-smsw-at` (HttpOnly, SameSite=Lax, path `/api/v1`),
  `__Secure-smsw-rt` (HttpOnly, SameSite=Strict, path refresh), metadata di
  `app.user_sessions`; sesi yang dicabut langsung ditolak.
- **MFA:** permission dari role `requires_mfa` baru efektif pada token `aal2`;
  `require_recent_mfa` untuk step-up aksi sensitif.
- **Otorisasi:** deny-by-default dari grant eksplisit. Penolakan diaudit.
- **CSRF:** cek `Origin` + token double-submit bertanda tangan HMAC yang terikat
  `session_id` untuk request cookie yang mengubah state.
- **Header:** CSP `default-src 'none'`, HSTS (preview/production), nosniff,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- **Input:** Pydantic `extra="forbid"`, batas panjang/pola, body maks 1 MiB,
  hanya `application/json`, TrustedHost, `X-Request-ID` disanitasi.
- **SQL:** teks SQL konstan + bind parameter (ruff `S608`); klaim JWT dan request
  ID dipasang transaction-local untuk RLS dan trigger audit.
- **Database runtime:** production memverifikasi `session_user = smsw_api`,
  `current_user = api_runtime`, dan `rolbypassrls = false` pada setiap transaksi.
  `SET LOCAL ROLE` serta `set_config(..., true)` di-reset pada commit/rollback;
  readiness menjalankan pemeriksaan identitas yang sama.
- **URL:** `redirect_to` hanya path relatif aplikasi; URL keluar ke Supabase
  dibangun dari konfigurasi + UUID tervalidasi (anti SSRF/URL injection).
- **Rate limit:** fixed-window bersama di Postgres dengan kunci HMAC, gagal
  tertutup (503) bila store tidak tersedia.
- **Audit:** login/gagal login, refresh, logout, pencabutan sesi, MFA, penolakan
  otorisasi, pembacaan audit → `audit.audit_events` tanpa PII (IP di-HMAC).

## Deploy

`Dockerfile` (dibangun dari `apps/api`) menjalankan uvicorn sebagai user non-root
tanpa header server dan tanpa proxy header (alamat klien dihitung aplikasi dari
`SMSW_TRUSTED_PROXY_COUNT`). Healthcheck Railway tetap memakai
`/api/v1/health/live`; readiness aplikasi menggunakan
`/api/v1/health/ready`. Semua konfigurasi dari env `SMSW_*` (lihat
`.env.example`); login database mengikuti
`infra/supabase/runbooks/runtime-login-roles.md`.

## Pengujian dan kontrak

```bash
uv run ruff check . && uv run mypy app scripts && uv run pytest
uv run python -m scripts.export_openapi   # regenerasi packages/api-client
```


## ISP document scanning worker

Run the dedicated ISP document scanner from this application package with:

```bash
uv run python -m app.workers.isp_document_scanner
```

The worker requires a dedicated smsw_worker database login, private Supabase Storage credentials, and a reachable ClamAV daemon. Configure SMSW_WORKER_DATABASE_URL, SMSW_SUPABASE_URL, SMSW_SUPABASE_SECRET_KEY, SMSW_CLAMD_HOST, and optionally SMSW_CLAMD_PORT, SMSW_WORKER_ID, SMSW_WORKER_POLL_SECONDS, and SMSW_WORKER_BATCH_SIZE. Do not run this worker until the ISP document scanning migration is applied and the private quarantine bucket, role grants, and RLS policies are verified. It claims only ISP document scan events and does not consume other outbox event types.


### Scanner database login provisioning

The scanner's database session login is `smsw_worker`, which is a `NOINHERIT` / `NOBYPASSRLS` member of `worker_runtime`. Apply the forward migration `20261205180200_isp_worker_login_provisioning.sql` only after review/approval, then provision a strong password for `smsw_worker` through the secured Supabase database control plane. Put the resulting connection string only in Railway's `SMSW_WORKER_DATABASE_URL` secret. The worker checks both `session_user = smsw_worker` and `current_user = worker_runtime`; it will fail closed if either identity or RLS bypass setting is wrong.
