# AGENTS.md — Aturan Implementasi Sejuta Masjid, Sejuta WiFi

Berkas ini mengikat **setiap** kontributor, manusia maupun agen AI (Claude, Codex,
Copilot, dll.), yang mengubah repositori ini. Baca seluruhnya sebelum menulis kode.
Bila ada aturan di sini yang bertentangan dengan permintaan tugas, berhenti dan
tanyakan ke pemilik produk; jangan memilih sendiri.

---

## 1. Sumber kebenaran dan urutan prioritas

Dokumen baseline ada di [`docs/`](docs/README.md). Bila dua dokumen bertentangan,
yang lebih atas menang, dan dokumen yang kalah harus direvisi (lewat ADR) sebelum
implementasi:

1. `docs/MASTER_PRD_v1.1.md` — aturan bisnis dan produk.
2. `docs/RBAC_PERMISSION_MATRIX_v1.1.md` — siapa boleh apa, field mana.
3. `docs/SYSTEM_ARCHITECTURE_v1.1.md` — arsitektur dan kontrol keamanan.
4. `docs/DATABASE_SCHEMA_v1.1.md` — model data logis.
5. `docs/API_CONTRACTS_v1.1.md` — kontrak REST `/api/v1`.
6. `docs/adr/` — keputusan teknis yang menyesuaikan baseline.
7. `docs/architecture/CURRENT_STATE_ARCHITECTURE_AND_INTEGRATION_MASTER.md` — peta implementasi aktual, jika tersedia.
8. `docs/IMPLEMENTATION_ROADMAP_v1.1.md` — referensi historis; bukan pengendali urutan kerja.

Roadmap v1.1 tidak lagi menjadi urutan fase yang mengikat karena struktur arsitektur
platform telah berkembang. Tentukan urutan implementasi dari Master PRD, ADR yang
berlaku, arsitektur aktual, dependensi kode/database, risiko keamanan, dan kondisi
integrasi live yang terdokumentasi. Jangan mengulang pekerjaan yang sudah ada hanya
karena nomor fase lama. Akses produksi untuk ISP tetap tertutup sampai kontrol
otorisasi, isolasi data, privasi, kontrak, dan operasionalnya benar-benar terpenuhi.

### Keputusan terbuka (PRD §19, Arsitektur §18)

Struktur legal, kontrak & harga ISP, model komisi, provider OTP/WhatsApp, retensi
data, pembayaran lewat platform atau ISP, hosting/queue, wilayah pilot, teks
notice privasi dan tujuan pemrosesan. **Jangan mengarang nilai untuk hal-hal ini.**
Buat titik konfigurasi yang wajib diisi dan gagal tegas (fail closed) bila kosong,
lalu catat sebagai keputusan terbuka di ADR.

---

## 2. Larangan mutlak: data palsu dan kode mati

Dilarang di seluruh kode yang berjalan di aplikasi (frontend, API, worker):

- Data **statis, mock, dummy, fake, sample, placeholder, scenario, simulated, demo,
  seed fiktif**, atau "contoh" yang ditampilkan seolah-olah data nyata.
- Angka grafik, KPI, tren, persentase, status, atau hitungan yang dikarang di
  klien (`[4, 7, 10, 14]`, `M1–M4` dari persentase, dll.).
- `Math.random()` / `random` / `uuid` di klien untuk membuat kode referensi, nomor
  tiket, atau ID bisnis. ID dan nomor referensi dibuat server.
- Login palsu: menerima identifier apa saja, tanpa password/OTP, atau sesi default
  `mfaVerified: true`.
- Fallback diam-diam ke data contoh saat API gagal (`?? seed[0]`, `ispJobs[0]` saat
  id tidak ditemukan). Saat gagal, tampilkan state error yang jujur.
- Gambar placeholder (`picsum.photos`, foto masjid sebagai "bukti instalasi").
- State bisnis yang hanya hidup di memori React/Context dan hilang saat refresh.
- Kode mati: fungsi, komponen, export, route, flag, file, atau dependensi yang tidak
  dipakai; kode yang di-comment; `TODO` tanpa nomor issue; cabang `if (false)`.

Yang **boleh**:

- **Fixture test** — hanya di folder test (`**/tests/**`, `**/__tests__/**`,
  `*.test.*`, `infra/supabase/tests/`), tidak pernah diimpor kode aplikasi, tidak
  memakai data pribadi asli.
- **Data referensi/tata kelola yang ditetapkan dokumen baseline** — misalnya
  katalog role & permission (RBAC §2–§4), kebijakan field ISP (RBAC §6), target
  default 20 minat (keputusan pemilik 2026-12-09, ADR 0005) dan durasi 12 bulan (PRD §1/§8). Data ini dimasukkan lewat
  migrasi bermerek jelas sebagai konfigurasi, dirujuk ke pasal dokumennya, dan
  bisa diubah hanya lewat jalur konfigurasi yang diaudit. Ini **bukan** seed/mock.
- Data wilayah administratif resmi yang diimpor dari sumber resmi dengan atribusi
  dan skrip impor yang dapat diulang.
- Konten editorial (FAQ, artikel) yang dikelola lewat CMS/tabel database, bukan
  hardcode di halaman. Satu pengecualian yang diputuskan pemilik produk (ADR 0005):
  pustaka artikel program di `apps/web/lib/content/programArticles.ts`, ditampilkan
  bersama artikel dari database. Artikel baru tetap lewat Admin > Konten.

Saat menyambungkan sebuah layar ke API nyata, **hapus** seed, state lokal, dan
kode mock yang digantikannya dalam PR yang sama. Inventaris mock yang harus
dihabisi ada di §9.

---

## 3. Struktur monorepo dan kepemilikan

```text
apps/
  web/          Next.js 15 PWA: publik, household, masjid, ISP, sponsor, finance,
                geo, support, admin (route group). Workspace @sejuta/web.
  api/          FastAPI (Python 3.12+, uv). Satu-satunya pintu data bisnis.
  worker/       Durable outbox worker; ClamAV scan handlers for ISP and mosque documents.
packages/
  ui/           Komponen UI bersama (@sejuta/ui).
  design-tokens/Token desain dan tokens.css (@sejuta/design-tokens).
  schemas/      Tipe kontrak bersama (@sejuta/schemas); kelak diturunkan dari OpenAPI.
  api-client/   Klien API bertipe dari OpenAPI FastAPI.
infra/
  supabase/     migrations/, tests/, README. Satu-satunya tempat skema database.
docs/           Dokumen baseline, adr/, design-references/.
```

- Package manager JS: **Bun** (versi di `packageManager`), workspace hoisted
  (`bunfig.toml`). Jangan menambah npm/yarn/pnpm lockfile.
- Python: **uv** dengan `pyproject.toml` + `uv.lock` per app Python.
- Impor lintas paket memakai nama workspace (`@sejuta/ui/ModalCard`), bukan path
  relatif keluar dari app (`../../packages/...`).
- `packages/*` tidak boleh mengimpor dari `apps/*`.
- Modul domain backend mengikuti Arsitektur §5.2: domain, use case, repository
  interface, adapter PostgreSQL, router/schema API, policy, event, test.
  Logika bisnis di service/domain, **bukan** di route handler.

---

## 4. Aturan backend (FastAPI, `apps/api`)

1. Semua akses data bisnis dari browser/mobile lewat **FastAPI `/api/v1`**. Klien
   tidak boleh query tabel bisnis lewat Supabase/PostgREST. Supabase di frontend
   hanya untuk Auth.
2. Token Supabase Auth divalidasi di FastAPI (issuer, audience, signature, expiry,
   rotasi kunci). Role/organisasi **diturunkan server**, tidak pernah dipercaya
   dari input klien.
3. **Deny-by-default:** setiap endpoint wajib dependency permission eksplisit
   (`<domain>.<resource>.<action>`, RBAC §3) dan policy scope (resource,
   organisasi, wilayah, field, waktu). Tidak ada permission generik (`admin.all`)
   dan tidak ada endpoint "god mode".
4. **SQL wajib parameterized** (bind parameter / ORM). Dilarang f-string,
   `%`-format, `.format()` atau konkatenasi untuk menyusun SQL. Sort/filter
   memakai allow-list, tidak pernah ekspresi mentah dari klien.
5. Request divalidasi Pydantic v2 (`extra="forbid"`, batas panjang, tipe ketat).
   Response lewat **DTO Pydantic allow-list** per aktor (publik, masjid, ISP,
   finance, privasi); jangan me-return model database mentah.
6. Envelope sukses/error sesuai API Contracts §1.3–§1.4 dan kode error §13.
   Jangan bocorkan stack trace, error SQL, hostname internal, token, atau detail
   policy.
7. Setiap **mutasi privileged** menulis audit event append-only (aktor, aksi,
   target, waktu, request ID, hasil) dalam transaksi yang sama.
8. Perintah kritis (create publik, finansial, assignment, aktivasi) wajib
   `Idempotency-Key`. `X-Request-ID` diterima/dibuat dan dikembalikan.
9. Transisi status lewat state machine eksplisit; transisi tidak valid →
   `INVALID_STATE_TRANSITION`. Target tercapai ≠ ISP terpilih ≠ instalasi ≠ aktif.
10. Efek samping (notifikasi, integrasi) lewat transactional outbox, bukan
    dipanggil langsung dari request.
11. Kredensial database terpisah untuk runtime, worker, migrasi, reporting.
    Service-role key hanya di server.
12. **Sesi browser lewat API, bukan supabase-js.** Login, refresh, logout, MFA
    TOTP dan step-up memakai `/api/v1/auth/*`; token Supabase hanya tersimpan di
    cookie HttpOnly (`__Secure-smsw-at`, `__Secure-smsw-rt`). Request cookie yang
    mengubah state wajib header `X-CSRF-Token` (dikirim otomatis oleh
    `@sejuta/api-client`) dan `Origin` yang ada di allow-list.
13. Endpoint tanpa resource scope memakai `require_permission("<kunci>")`;
    endpoint ber-scope memanggil `actor.has_permission(kunci, organization_id=…,
    region_id=…)` di service setelah resource dimuat. Aksi sensitif memanggil
    `require_recent_mfa(actor, settings.step_up_max_age_seconds)`. Role dengan
    `requires_mfa` tidak memberi izin apa pun sebelum sesi `aal2`.
14. Setiap perubahan schema request/response wajib meregenerasi klien:
    `cd apps/api && uv run python -m scripts.export_openapi`. Test
    `test_generated_client_matches_api_schema` gagal bila `packages/api-client`
    usang. Frontend tidak memakai `fetch` ke `/api/v1` selain lewat paket itu.

## 5. Aturan database (`infra/supabase`)

- Migrasi SQL di `infra/supabase/migrations/<timestamp>_<grup>.sql`, urut sesuai
  grup Roadmap §4 (0001 platform_foundation … 0015 rls_hardening).
- Konvensi DATABASE_SCHEMA §2–§4: UUID non-sekuensial, `timestamptz` UTC,
  `numeric(18,2)` + `currency`, `created_at/updated_at/created_by`, FK dan
  constraint lengkap, ledger dan audit append-only.
- RLS aktif dan deny-by-default pada setiap tabel yang bisa terpapar; tanpa
  `USING (true)` untuk tabel aplikasi. Test RLS memakai role runtime asli.
- Data PII dipisah; nilai pencarian rendah-entropi memakai HMAC berkunci.
- **Tidak ada migrasi yang diterapkan ke project Supabase mana pun tanpa
  persetujuan eksplisit pemilik produk.** Perubahan destruktif butuh rencana
  migrasi yang disetujui.

## 6. Aturan frontend (`apps/web`)

- Semua data dari `packages/api-client` bertipe. Tidak ada `fetch` ad-hoc ke
  backend dan tidak ada akses tabel Supabase langsung.
- Setiap layar punya state **loading, empty, error, offline** yang jujur.
- Pemeriksaan izin di UI hanya untuk tampilan; keputusan akhir selalu di API.
- Tidak ada rahasia di variabel `NEXT_PUBLIC_*`.
- Ikuti design system (PRD §10, Arsitektur §8) dan aksesibilitas WCAG 2.2 AA (PRD §10.5 dan Arsitektur §8.4).

## 7. Keamanan

Wajib mematuhi [`SECURITY.md`](SECURITY.md): validasi input, CSP/HSTS/security
headers, CSRF untuk sesi cookie, CORS allow-list, rate limit, anti-SQLi, anti URL
injection/open redirect/SSRF, keamanan upload, privasi household dan isolasi ISP.
Jangan pernah commit rahasia; `.env.example` hanya berisi nama variabel.

---

## 8. Definition of Done

Sebuah perubahan selesai hanya bila (Roadmap §10, Arsitektur §19, RBAC §12):

- [ ] Kebutuhan dan kriteria penerimaan fase terpenuhi, tanpa data palsu (§2).
- [ ] Logika domain di backend dan teruji (unit + integrasi dengan PostgreSQL).
- [ ] Kontrak API terdokumentasi di OpenAPI; frontend memakai klien bertipe.
- [ ] Permission + scope eksplisit per endpoint; projection field per aktor;
      test matriks otorisasi (RBAC §10) yang relevan lulus.
- [ ] Audit event untuk aksi sensitif; privasi/consent terpenuhi.
- [ ] Migrasi direview; RLS diuji dengan role runtime.
- [ ] Lint, typecheck, test, scan keamanan lulus di CI.
- [ ] Observability dan penanganan kegagalan ada; runbook/dokumen diperbarui.
- [ ] Mock/seed/state lokal yang digantikan sudah dihapus.

Status yang dilaporkan hanya: `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`,
`READY_FOR_REVIEW`, `DONE_VERIFIED`. **Build sukses, PR merged, atau CI hijau saja
bukan bukti selesai.** Laporan fase menyertakan rentang commit, ID migrasi dan
environment, test yang dijalankan beserta hasilnya, celah dan risiko.

## 9. Inventaris mock yang harus dihapus (per Desember 2026)

Status 9 Desember 2026: seluruh portal (publik, masjid, kampanye, ISP, sponsor,
finance, geo, support, admin) membaca API nyata. `lib/data/seed.ts`,
`lib/data/portalsSeed.ts`, `lib/data/articles.ts` (diganti pustaka artikel program, ADR 0005), kode referensi `Math.random()`,
angka grafik karangan, `SAMPLE_EVIDENCE_URLS`/`INITIAL_DOCS`, dan remotePattern
`picsum.photos` sudah dihapus. `lib/store/AppContext.tsx` kini hanya memegang
preferensi perangkat (tema, favorit masjid di localStorage, status kuota Maps,
toast) dan view sesi yang diturunkan dari `GET /auth/me`.

Audit 10 Desember 2026: sisa Google AI Studio dihapus (rute `/api/ai/search`
Gemini tanpa autentikasi, panel Google Workspace + Firebase + `/api/workspace/*`,
paket `@sejuta/auth`, `metadata.json`), begitu pula `/admin/reports` berangka
karangan (kini `GET /public/platform` + `GET /admin/geo/regions`), tombol "2FA"
dan daftar pengguna palsu di akun Finance, preferensi notifikasi/bahasa yang
hanya tersimpan di memori, serta indikator "Kesiapan 100%" di splash portal.
Halaman akun setiap portal memakai `AccountSecurityPanel` (`GET/DELETE /auth/sessions`).

Bila menemukan sisa data statis/mock baru, hapus di PR yang sama dan catat di sini.

## 9.1 Secure ISP document scanning

- ISP uploads must land in the private isp-document-quarantine bucket, never directly in isp-documents.
- A document is not downloadable or reviewable until a dedicated worker verifies its SHA-256 and ClamAV reports a clean result.
- The scan request is inserted into integration.outbox_events in the same database transaction as document metadata.
- The scanner worker connects as the dedicated smsw_worker_login LOGIN role and switches to worker_runtime per transaction. The smsw_worker group role remains NOLOGIN; both identities must remain NOINHERIT/NOBYPASSRLS as applicable. The database password is provisioned out-of-band and stored only in the Railway worker secret. It may read ISP document metadata and update only scan/storage bookkeeping; it cannot review documents or access household PII.
- Only clean documents are promoted to isp-documents. Infected/terminally failed objects remain private in quarantine; never issue signed URLs for them.
- Configure SMSW_WORKER_DATABASE_URL (login smsw_worker_login), SMSW_SUPABASE_URL, SMSW_SUPABASE_SECRET_KEY, SMSW_CLAMD_HOST, and SMSW_CLAMD_PORT as Railway service secrets. Set the smsw_worker_login database password through the secured database control plane; never put it in a migration or repository.
- The worker claims only isp.document.scan_requested and mosque.document.scan_requested events, each through its own claim function. It must not consume unrelated outbox events owned by other handlers.
- Mosque documents are scanned in place in the private mosque-documents bucket (migration 20261209100000). The worker reads them only through mosque.document_for_scan and records verdicts only through mosque.settle_document_scan; the API signs download links only for clean documents.

## 10. Cara kerja

- **Semua implementasi langsung di branch `main`.** Jangan membuat branch baru
  (termasuk branch fitur, `claude/*`, atau branch sementara) dan jangan membuka PR
  dari branch lain, kecuali pemilik produk memintanya secara eksplisit.
- Sebelum mulai dan sebelum push: `git pull --rebase origin main` agar tidak
  menimpa pekerjaan lain; jangan pernah `git push --force` ke `main`.
- Commit kecil per modul/fase dengan Conventional Commits; setiap commit harus
  lulus lint, typecheck, build, dan test sebelum di-push.
- Jalankan sebelum PR: `bun run lint`, `bun run typecheck`, `bun run build`, dan
  untuk Python `uv run ruff check`, `uv run pytest` di app terkait.
- Jangan melemahkan, men-skip, atau menghapus test untuk membuat CI hijau.
- Jangan menulis data pribadi asli ke log, fixture, issue, atau PR.
