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
`app.rate_limit_counters`, `audit.audit_events`) sudah diterapkan, dan
`SMSW_DATABASE_URL` memakai login role turunan `api_runtime` (lihat
`infra/supabase/runbooks/runtime-login-roles.md`, termasuk bootstrap admin pertama).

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

`GET /auth/step-up/challenge` hanya membaca status; pembuatan challenge memakai
POST agar method GET tetap bebas efek samping.

## Kontrol keamanan

- **Autentikasi:** verifikasi JWT via JWKS (issuer, audience, exp/nbf, `sub`,
  `session_id`, `role=authenticated`), cache kunci dengan refresh terbatas.
- **Sesi:** cookie `__Secure-smsw-at` (HttpOnly, SameSite=Lax, path `/api/v1`),
  `__Secure-smsw-rt` (HttpOnly, SameSite=Strict, path refresh), metadata di
  `app.user_sessions`; sesi yang dicabut langsung ditolak. Refresh 12 jam untuk
  role privileged, 7 hari untuk lainnya.
- **MFA:** permission dari role `requires_mfa` baru efektif pada token `aal2`;
  `require_recent_mfa` untuk step-up aksi sensitif.
- **Otorisasi:** deny-by-default dari grant eksplisit (keanggotaan organisasi
  aktif pada organisasi `approved`, atau penugasan platform/wilayah yang belum
  dicabut/kedaluwarsa). Penolakan diaudit.
- **CSRF:** cek `Origin` + token double-submit bertanda tangan HMAC yang terikat
  `session_id` untuk request cookie yang mengubah state.
- **Header:** CSP `default-src 'none'`, HSTS (preview/production), nosniff,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- **Input:** Pydantic `extra="forbid"`, batas panjang/pola, body maks 1 MiB,
  hanya `application/json`, TrustedHost, `X-Request-ID` disanitasi.
- **SQL:** teks SQL konstan + bind parameter (ruff `S608`), klaim JWT dan request
  ID dipasang per transaksi (`set_config(..., true)`) untuk RLS dan trigger audit.
- **URL:** `redirect_to` hanya path relatif aplikasi; URL keluar ke Supabase
  dibangun dari konfigurasi + UUID tervalidasi (anti SSRF/URL injection).
- **Rate limit:** fixed-window bersama di Postgres dengan kunci HMAC, gagal
  tertutup (503) bila store tidak tersedia.
- **Audit:** login/gagal login, refresh, logout, pencabutan sesi, MFA, penolakan
  otorisasi, pembacaan audit → `audit.audit_events` tanpa PII (IP di-HMAC).

## Pengujian dan kontrak

```bash
uv run ruff check . && uv run mypy app scripts && uv run pytest
uv run python -m scripts.export_openapi   # regenerasi packages/api-client
```
