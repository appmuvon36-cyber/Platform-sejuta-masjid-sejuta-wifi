# SECURITY.md — Kebijakan & Baseline Keamanan

Sejuta Masjid, Sejuta WiFi memproses data pribadi household, data mitra ISP, dan
data keuangan. Kontrol di bawah ini **wajib** (sumber: PRD §12, Arsitektur §10,
API Contracts §14, RBAC §8–§10). Kontrol yang belum diterapkan dicatat sebagai
celah di §12, tidak diklaim sudah ada.

## 1. Melaporkan kerentanan

Jangan membuat issue publik. Laporkan secara privat lewat GitHub Security
Advisory repositori ini ("Report a vulnerability"). Sertakan langkah reproduksi,
dampak, dan versi/commit. Jangan menyertakan data pribadi asli.

## 2. Autentikasi & sesi

- Supabase Auth sebagai identity provider; FastAPI memvalidasi JWT (issuer,
  audience, signature via JWKS, `exp`/`nbf`, rotasi kunci). Token kedaluwarsa,
  dicabut, atau milik akun nonaktif → `401`.
- Sesi browser memakai cookie `HttpOnly; Secure; SameSite=Lax` (Strict untuk
  admin) di origin first-party; token tidak disimpan di `localStorage`.
- MFA wajib untuk Super Admin dan operator privileged; step-up (`428
  STEP_UP_REQUIRED`) untuk aksi sensitif; dual approval sesuai konfigurasi.
- Sesi privileged lebih pendek; pencabutan sesi di server; tanpa akun admin
  bersama; break-glass terbatas waktu dan diaudit.

## 3. Otorisasi

- Deny-by-default; setiap endpoint punya permission `<domain>.<resource>.<action>`
  dan policy scope (resource, organisasi, wilayah, field, waktu, state).
- Role/organisasi tidak pernah diambil dari input klien.
- Projection field per aktor; IDOR dicegah dengan pengecekan kepemilikan/assignment
  dan respons `404` yang menyamarkan keberadaan resource.
- RLS Supabase sebagai defense-in-depth, diuji dengan role runtime asli.

## 4. Validasi input & encoding output

- Semua input divalidasi di server dengan Pydantic v2 (`extra="forbid"`, panjang
  maksimum, regex/enum, tipe ketat). Validasi frontend hanya untuk UX.
- Normalisasi nomor telepon ke E.164; email dinormalisasi; teks bebas dibatasi
  panjangnya dan disimpan apa adanya, di-encode saat dirender.
- Batas ukuran body request di API dan reverse proxy.
- Frontend tidak memakai `dangerouslySetInnerHTML` untuk konten dari pengguna;
  Markdown dirender tanpa HTML mentah.

## 5. SQL injection

- Hanya query parameterized (bind parameter driver atau SQLAlchemy Core/ORM).
- Dilarang membangun SQL dengan f-string, `%`, `.format()`, atau konkatenasi.
- Kolom sort/filter dari allow-list; identifier dinamis tidak pernah dari klien.
- Akun database runtime dengan hak minimum; tidak memakai owner/service role
  untuk request pengguna.

## 6. URL injection, open redirect, SSRF

- Parameter redirect (`next`, `returnTo`) hanya menerima path relatif internal
  dari allow-list; URL absolut ditolak.
- Tidak ada data sensitif di URL, query string, log, atau analytics.
- Server tidak mengambil URL yang diberikan pengguna. Integrasi keluar memakai
  host allow-list, hanya `https`, menolak IP privat/loopback/link-local/metadata,
  tanpa mengikuti redirect ke host lain, dengan timeout dan batas ukuran.
- Path parameter divalidasi sebagai UUID/slug berpola ketat.

## 7. CSRF & CORS

- Mutasi berbasis cookie wajib token CSRF (double-submit atau synchronizer) plus
  pengecekan `Origin`/`Referer` terhadap allow-list.
- CORS allow-list eksplisit per environment; tanpa `*` bila credentials dipakai.
- Endpoint bearer-token murni tetap memeriksa `Origin` untuk aksi sensitif.

## 8. Security headers & CSP

Diterapkan di Next.js (`apps/web`) dan FastAPI (`apps/api`):

- `Content-Security-Policy` berbasis nonce: `default-src 'self'`; `script-src
  'self' 'nonce-…' 'strict-dynamic'`; `object-src 'none'`; `base-uri 'self'`;
  `frame-ancestors 'none'`; `form-action 'self'`; `connect-src` hanya origin API
  dan provider yang disetujui (mis. tile peta OpenFreeMap, ADR 0007). Admin memakai CSP lebih ketat.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
  `Permissions-Policy` minimum (geolocation hanya bila dibutuhkan),
  `Cross-Origin-Opener-Policy: same-origin`.
- Respons API berisi data pribadi: `Cache-Control: no-store`.

## 9. Rate limiting & anti-abuse

- Rate limit per IP, akun, nomor telepon, dan endpoint; storage terpusat
  (bukan memori proses) agar konsisten di banyak instance.
- Wajib untuk: form minat publik, OTP, login/sesi, pencarian, ekspor, upload.
- OTP: masa berlaku pendek, batas percobaan, cooldown, dan lockout (`423`).
- Respons anti-enumerasi (pesan sama untuk akun ada/tidak ada).
- Proteksi bot pada form publik (provider ditetapkan lewat ADR).
- Respons limit: `429 RATE_LIMITED` dengan `Retry-After`.

## 10. Upload & storage

- Validasi MIME dari isi file (magic bytes), ekstensi, dan ukuran; nama file
  dibuat server.
- Pindai malware dan karantina sebelum file tersedia.
- Bucket Supabase Storage privat; akses hanya lewat signed URL berumur pendek
  yang dibuat setelah otorisasi; unduhan bukti dan dokumen diaudit.

## 11. Privasi household & isolasi ISP

- Endpoint publik dan portal masjid hanya menerima agregat, tanpa PII household.
- ISP hanya melihat job yang ditugaskan ke organisasinya, dengan field minimum,
  selama assignment aktif; akses hilang segera saat kedaluwarsa, reassignment,
  atau suspensi ISP. ISP tidak bisa self-assign, enumerasi, atau ekspor massal.
- Pengungkapan lead ke ISP mengikuti tujuh syarat PRD §12.3 dan dicatat.
- Consent dicatat dengan versi notice; penarikan consent dan permintaan subjek
  data punya lifecycle teraudit.

## 12. Rahasia, logging, dan rantai pasok

- Rahasia hanya di secret manager/environment; `.env.example` hanya nama
  variabel; service-role key Supabase tidak pernah di bundle klien atau
  `NEXT_PUBLIC_*`.
- Log terstruktur dengan `request_id`; tanpa token, password, PII lengkap, atau
  dokumen. Error ke klien memakai envelope standar tanpa stack trace/SQL.
- Audit log append-only untuk login/MFA, perubahan role, akses PII, ekspor,
  perubahan consent, transisi kampanye, alokasi ISP, aktivasi layanan, keuangan,
  dan break-glass.
- CI: secret scanning (gitleaks), audit dependensi, lint/typecheck/test. SAST
  dan scan container ditambahkan saat image deploy dibuat (Fase 12).
- Lockfile wajib di-commit (`bun.lock`, `uv.lock`).

## 13. Status penerapan — audit 5 Desember 2026

| Kontrol | Status aktual | Bukti / batasan |
|---|---|---|
| Secret scanning | Implemented | Gitleaks CI run 47522117980 SUCCESS |
| JWT/JWKS verification | Implemented in code/tests | Live Supabase Auth session belum diuji; belum ada Auth user |
| HttpOnly cookies, session revocation, CSRF, Origin | Implemented in code/tests | Production API belum live |
| RBAC, MFA, active organization context | Implemented in API/database | Migrations 110007/110008 applied; runtime DB login belum aktif |
| RLS | Enabled on 81/81 domain tables | FORCE RLS 0/81; runtime role must remain non-owner/NOBYPASSRLS |
| SECURITY DEFINER event-trigger execute | Hardened | anon/authenticated/service_role EXECUTE=false; Security Advisor WARN cleared |
| SQL injection prevention | Implemented in code/tests | Parameterized psycopg queries and allow-listed filters |
| CSP, HSTS, security headers | Implemented in source | Deployed HTTP response headers not yet verified against live API |
| Rate limiting | Implemented in source/tests | Production runtime behavior not yet verified |
| SSRF, URL injection, open redirect | Implemented in source/tests | Provider allow-list/configuration remains environment-dependent |
| Household PII encryption/HMAC | Implemented in source/tests | No real household records exist |
| Storage access | Partial | Private mosque-documents bucket and public-media bucket exist; Storage policies count 0; API secret key missing, uploads fail closed |
| Malware scanning/quarantine | Not verified | No worker service exists; do not claim production malware scanning |
| ISP tenant isolation | Partial | DB active-organization context and API Actor implemented; no live login-role negative test |
| Audit append-only | Implemented in schema/code | Live privileged workflow not verified |
| Background outbox processing | Not implemented | Outbox tables exist, but apps/worker and Railway worker service do not |
| Production runtime | Blocked | API deployment failed because SMSW_DATABASE_URL is absent |

Security Advisor now reports one INFO finding: app.reference_counters has RLS enabled and no direct policy. This is intentionally deny-by-default; access is through approved database functions. There are no remaining WARN findings at this snapshot.

Remaining release blockers:
1. Provision smsw_api LOGIN password and set SMSW_DATABASE_URL as a Railway secret.
2. Configure SMSW_SUPABASE_SECRET_KEY if uploads/signed downloads are required.
3. Deploy API and verify health, readiness and a real transaction.
4. Provision the first Auth user and security_admin bootstrap with TOTP MFA.
5. Execute live RLS/authorization positive and negative tests.
6. Implement a durable worker before claiming outbox, notification or scheduled workflows are operational.
7. Verify GitHub branch protection/required checks; the current GitHub connector returns 403 for the branch-protection endpoint.
