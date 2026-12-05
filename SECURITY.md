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
  dan provider yang disetujui (mis. Google Maps). Admin memakai CSP lebih ketat.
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

## 13. Status penerapan (5 Desember 2026)

| Kontrol | Status |
|---|---|
| Secret scanning di CI | Ada (gitleaks, `.github/workflows/ci.yml`) |
| Konfigurasi Firebase dari env, bukan file ter-commit | Ada; API key lama masih ada di riwayat git dan perlu dibatasi/di-rotate di Google Cloud |
| Autentikasi nyata, RBAC, audit | Belum — Fase 01–02 |
| CSP/HSTS/security headers | Belum — dikerjakan bersama kerangka FastAPI dan Next.js |
| Rate limit, CSRF, CORS allow-list | Belum — kerangka FastAPI |
| RLS Supabase | Belum — migrasi Fase 01 |
| Login palsu dan data seed di `apps/web` | Masih ada; lihat inventaris AGENTS.md §9 |
| `app/api/ai/*` dan `app/api/workspace/*` | Belum ada rate limit; meneruskan pesan error upstream |
