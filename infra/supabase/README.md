# infra/supabase — Skema database P0

Migrasi PostgreSQL/Supabase untuk modul P0 Sejuta Masjid, Sejuta WiFi, diturunkan dari
`docs/DATABASE_SCHEMA_v1.1.md`, `docs/RBAC_PERMISSION_MATRIX_v1.1.md`, `docs/API_CONTRACTS_v1.1.md`
dan urutan grup migrasi `docs/IMPLEMENTATION_ROADMAP_v1.1.md` §4.

## Isi migrasi

| File | Grup Roadmap | Isi |
|---|---|---|
| `20261205000100_platform_foundation.sql` | 0001 | Schema domain, role DB runtime (`api_runtime`, `worker_runtime`, `analytics_reader`), helper aktor & trigger bersama |
| `20261205000200_identity_organizations.sql` | 0002 | `app.profiles`, organizations, members, invitations, user_sessions, idempotency_keys, rate_limit_counters |
| `20261205000300_roles_permissions.sql` | 0003 | Katalog role & permission (RBAC §2–§4), `app.role_assignments` (tanpa self-grant), `has_permission`, registrasi organisasi |
| `20261205000400_audit_security.sql` | 0004 | `audit.audit_events` append-only, `app.approval_requests` (dual control), `integration.outbox_events` |
| `20261205000500_regions_mosques.sql` | 0005 | Referensi wilayah Kemendagri (kosong), regions, addresses, mosques, pengurus, dokumen masjid |
| `20261205000600_campaigns.sql` | 0006 | Kampanye, area kelayakan, media, state machine, riwayat append-only |
| `20261205000700_privacy_households.sql` | 0007 | Tujuan pemrosesan, notice consent immutable, consent records, household + kontak terenkripsi, interest forms, counter progres transaksional, grant & log akses data, DSR, `household.submit_interest` |
| `20261205000800_isp_registry.sql` | 0008 | ISP partner (aplikasi/registry), dokumen, coverage, paket, kontrak |
| `20261205000900_allocation_jobs.sql` | 0009 | Assignment ISP, leads, field policy (RBAC §6.1), service jobs, evidence, grant otomatis berbasis consent, kedaluwarsa akses |
| `20261205001000_service_lifecycle.sql` | 0010 | Layanan WiFi masjid, verifikasi independen, aktivasi, periode 12 bulan kalender, outage, renewal |
| `20261205001300_integration_outbox.sql` | 0013 (bagian P0) | Webhook, log provider, klaim/settle/replay outbox untuk worker |
| `20261205001400_reporting_views.sql` | 0014 (bagian P0) | View publik non-PII (progres kampanye, direktori masjid), rekonsiliasi counter |
| `20261205001500_rls_hardening.sql` | 0015 | RLS di semua tabel, grant per kolom, guard aktor per status, propagasi status organisasi |
| `20261205001600_region_code_import.sql` | ADR 0002 | Provenance impor `app.region_code_imports`, `app.import_region_codes()`, validasi `app.validate_region_codes()` + trigger alamat |
| `20261205001610_interest_without_otp.sql` | ADR 0002 | Tanpa OTP (telepon angka saja), pin rumah terenkripsi wajib, `submit_interest` v2 langsung `valid` setelah cek server |
| `20261205001620_privacy_notice_v1.sql` | ADR 0002 | 3 tujuan pemrosesan + notice privasi v1.0 (draf platform, menunggu tinjauan hukum) |
| `20261205001700_sponsorship_ads.sql` | 0011 (P1) | Inbox notifikasi in-app, nomor referensi server, role `sponsor_admin`, pengajuan sponsor, sponsor (verifikasi oleh operator lain), perjanjian (aktivasi oleh operator lain), alokasi (tidak melebihi dana masuk, persetujuan independen), laporan dampak dari data nyata, domain iklan (review independen, penayangan kontekstual, event dedup) |
| `20261205001800_finance_ledger.sql` | 0012 (P1) | Bagan akun, jurnal + entri double-entry append-only (seimbang saat commit), transaksi yang memposting jurnal & mendanai sponsorship, rekonsiliasi, penyesuaian/pembalikan dengan dual approval, invoice, settlement mitra dual control |
| `20261205001900_support_notifications.sql` | 0013 (P1) | Tiket dukungan + event append-only (catatan internal tersembunyi dari pemohon), artikel FAQ/panduan/pengumuman di database |
| `20261205002000_content_media.sql` | Konten | Berita/artikel, media, galeri, bucket storage `mosque-documents` (privat) dan `public-media` (publik) |
| `20261205170000_isp_private_storage.sql` | ISP security | Private ISP quarantine/final buckets and narrow worker scan/audit grants (pending approval) |
| `20261205180000_isp_evidence_governance.sql` | ISP allocation | Structured capacity, contractual SLA metrics/thresholds, conflict disclosure/review and candidate evidence gates (pending approval) |
| `20261205002100_households_platform_only.sql` | ADR 0003 | Data warga hanya untuk tim resmi platform: tanpa lead/job/grant ISP untuk rumah, status minat `contacted`, notice privasi v2.0 |
| `20261205002200_household_operator.sql` | ADR 0003 | Role `household_operator` + permission `household_interest.contact`: baca/koreksi kontak dan alamat warga, input minat `assisted`, hapus = anonimisasi `household.anonymize_household()` |
| `20261209000100_privacy_requests.sql` | ADR 0004 | Permintaan hak subjek data tanpa akun: pengajuan terverifikasi referensi minat + HMAC telepon, pelacakan dengan referensi, tenggat 72 jam dari server, mesin status, audit dan outbox |
| `20261209110000_household_target_20.sql` | ADR 0005 | Target default kampanye 20 minat valid; kampanye yang belum mencapai target turun dari 25 ke 20, yang sudah ≥ 20 minat valid masuk `target_reached` lewat mesin status |
| `20261209120000_program_packages.sql` | ADR 0006 | Katalog paket internet program (100/250/300/400 Mbps), paket pilihan wajib di minat warga lewat `household.submit_interest_with_package` |
| `20261211120000_allow_self_approval.sql` | ADR 0010 | Pembuat boleh menyetujui pekerjaannya sendiri (masjid, kampanye, dokumen, ISP, sponsor, iklan, layanan, keuangan, role); permission, MFA dan audit tetap berlaku |
| `20261211130000_verified_mosques_public.sql` | ADR 0011 | Verifikasi masjid langsung menampilkannya di direktori publik (pengurus tetap bisa menyembunyikan); masjid terverifikasi yang masih tersembunyi ditampilkan sekali, tercatat di audit log |
| `20261212000000_simplified_campaign_flow.sql` | ADR 0012 | Registrasi = pengajuan verifikasi (draf lama jadi `submitted`), verifikasi `submitted → verified/rejected` langsung, masjid ditolak tetap bisa diperbaiki (organisasi `pending`), kampanye boleh diajukan sebelum verifikasi tetapi disetujui/terbit hanya untuk masjid terverifikasi, reviewer boleh mengajukan draf saat menyetujui, `campaign_events.occurred_at` = `clock_timestamp()`, izin `mosque.contact.read` + fungsi `mosque.manager_contacts` (telepon & email pengurus) |
| `20261212010000_campaign_notifications_manager_notice.sql` | ADR 0013 | Notifikasi in-app untuk status kampanye & masjid (bukan lagi event outbox tanpa konsumen; event tertunda dikirim lalu `processed`), pemberitahuan privasi `mosque_manager_privacy` 1.0, trigger `mosque.reject_nearby_duplicate` (nama sama ≤ 150 m → `MOSQUE_ALREADY_REGISTERED`) |
| `20261212020000_outbox_events_in_app.sql` | ADR 0014 | Trigger minat, ISP, penugasan, pekerjaan, layanan WiFi, permintaan privasi dan penarikan persetujuan menulis notifikasi in-app, bukan event outbox tanpa konsumen; outbox hanya untuk pemindaian dokumen; event lama tanpa konsumen → `dead_letter` (`NO_CONSUMER`) |

Migrasi P1 diberi timestamp sesudah 0015/0016 (bukan 0011/0012) karena memakai helper RLS 0015 dan harus
diterapkan sesudah set P0 yang sudah live. Nomor grup logisnya tetap 0011, 0012 dan 0013.
Sengaja tidak dibuat: aturan/event komisi ISP (model komisi dan harga ISP adalah keputusan terbuka PRD §19) dan
bagan akun bawaan (keputusan akuntansi tim finance, dibuat lewat API yang diaudit).

## Kontrak runtime untuk FastAPI

Setiap request = satu transaksi:

```sql
set local role api_runtime;
select set_config('request.jwt.claims', '<klaim JWT Supabase yang sudah diverifikasi>', true);
select set_config('request.id', '<request id>', true);
select set_config('app.reason_code', '<KODE_ALASAN>', true); -- opsional, untuk transisi status
```

- Login role per environment dibuat di luar repo sebagai `NOINHERIT` dan hanya menjadi anggota `api_runtime`
  (atau `worker_runtime` untuk worker). Tidak memakai `service_role` untuk logika bisnis. Langkahnya:
  [`runbooks/runtime-login-roles.md`](runbooks/runtime-login-roles.md).
- Schema bisnis tidak diekspos lewat PostgREST; `anon`/`authenticated` tidak punya hak apa pun di sana.
- Kolom `*_ciphertext` diisi hasil enkripsi oleh FastAPI (kunci di server, `key_version`), kolom `*_hmac` /
  `deduplication_key` diisi HMAC berkunci. Database tidak pernah menerima PII household dalam bentuk polos.
- Kode error domain muncul di pesan exception (`DUPLICATE_INTEREST`, `CONSENT_REQUIRED`, `INVALID_STATE_TRANSITION`,
  `FORBIDDEN`, `INDEPENDENT_VERIFICATION_REQUIRED`, `REGION_CODE_INVALID`,
  `REGION_CODE_REQUIRED`, `LOCATION_PIN_REQUIRED`, dst.) untuk dipetakan ke error envelope API.

## Data referensi dan konfigurasi

1. **Kode wilayah Kemendagri** (`app.provinces/cities/districts/villages`) tidak ada di migrasi. Datanya diimpor
   dengan skrip yang dipin ke sumber dan checksum (ADR 0002):

   ```bash
   PGHOST=... PGUSER=<role migrasi> PGDATABASE=... python3 -I infra/supabase/scripts/import_region_codes.py
   ```

   Impor idempoten dan tercatat di `app.region_code_imports`. Kode yang hilang dari sumber tetapi masih dipakai
   alamat membuat impor gagal.
2. **Tujuan pemrosesan dan notice privasi** dimuat oleh migrasi `20261205001620` (v1.0) dan
   `20261205002100` (v2.0, tanpa berbagi data ke ISP; v1.0 dan tujuan `provider_contact_if_assigned`
   dipensiunkan). Teksnya disusun platform atas permintaan pemilik produk dan menunggu tinjauan hukum.
   Revisi diterbitkan sebagai versi notice baru.
3. **Administrator pertama** dibuat oleh pemilik migrasi dengan `grant_channel = 'bootstrap'` pada
   `app.role_assignments` (api_runtime tidak bisa membuat jalur bootstrap).

## Menjalankan tes

```bash
PGHOST=... PGPORT=... PGUSER=postgres infra/supabase/tests/run.sh
```

Skrip membuat database lokal sekali pakai, memasang stub objek Supabase (`tests/00_supabase_local_stub.sql`),
menerapkan semua migrasi berurutan, lalu menjalankan `tests/10_p0_workflow_and_rls.sql` dan
`tests/20_p1_sponsorship_finance_support.sql` (P0: impor kode wilayah, alur
masjid → kampanye → minat warga → tindak lanjut tim platform → assignment ISP → instalasi masjid → aktivasi,
plus uji bahwa ISP tidak pernah bisa membaca data warga dan uji allow/deny RLS dari RBAC §10;
P1: onboarding & verifikasi sponsor, perjanjian, alokasi vs dana, jurnal seimbang, pembalikan/koreksi dual approval,
settlement, review & penayangan iklan, tiket dukungan dan notifikasi; konten: `tests/30_content_media.sql`;
total 167 assertion).
Fixture tes hanya ada di database tes itu. Jangan jalankan skrip ini ke project Supabase.


## Production migration reconciliation — 2026-12-05

The configured Supabase project records 25 applied migrations. The latest forward migrations are:
- 20261205110007_session_active_organization
- 20261205110008_runtime_role_wrappers
- 20261205130000_revoke_public_rls_trigger_execute

Verification confirms active_organization_id exists; runtime wrappers are NOLOGIN/NOINHERIT/NOBYPASSRLS;
anon, authenticated and service_role cannot execute public.rls_auto_enable(). No business data was seeded
or deleted. smsw_api remains NOLOGIN until its owner-managed password is provisioned using the runbook.
Railway API lacks SMSW_DATABASE_URL, so a live FastAPI-to-PostgreSQL transaction is not verified.


## ISP document scanning and provider evidence — 2026-12-05

The repository now includes a dedicated worker under `apps/worker`. It claims
`isp.document.uploaded` events from the existing transactional outbox, validates
quarantined ISP documents against stored size/MIME/SHA-256 metadata, scans with
ClamAV INSTREAM, promotes clean files from the private quarantine bucket to the
private verified bucket, and records scan audit events. Worker access is limited
to document scan/storage metadata and the existing `worker_runtime` database
role. The worker login, Storage secret, private ClamAV service, Railway worker
service and bucket migration are provisioning dependencies.

Migration `20261205170000_isp_private_storage.sql` and
`20261205180000_isp_evidence_governance.sql` are committed but not applied.
The Supabase project still records 26 applied migrations (latest
`20261205151615_rate_limit_maintenance_function`) at the last read-only check.
No production data was changed by this implementation.
