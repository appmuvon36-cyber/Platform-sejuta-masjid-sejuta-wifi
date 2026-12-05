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

Grup 0011 (sponsorship/ads), 0012 (finance) dan bagian support/notifikasi 0013 adalah P1 dan menyusul.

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
  `FORBIDDEN`, `SELF_APPROVAL_FORBIDDEN`, `INDEPENDENT_VERIFICATION_REQUIRED`, dst.) untuk dipetakan ke error envelope API.

## Data yang sengaja TIDAK diisi migrasi

Wajib diisi oleh pihak berwenang sebelum produksi (MASTER_PRD §19, AGENTS.md §2):

1. Referensi wilayah (`app.provinces/cities/districts/villages`) dari dataset kode wilayah resmi Kemendagri,
   dengan `source` dan `source_version`.
2. Tujuan pemrosesan (`privacy.processing_purposes`) dan teks notice consent (`privacy.consent_notices`) setelah
   disetujui legal/privasi. Tanpa ini `household.submit_interest` menolak dengan `PRIVACY_CONFIGURATION_MISSING`.
3. Administrator pertama: dibuat oleh pemilik migrasi dengan `grant_channel = 'bootstrap'` pada
   `app.role_assignments` (api_runtime tidak bisa membuat jalur bootstrap).

## Menjalankan tes

```bash
PGHOST=... PGPORT=... PGUSER=postgres infra/supabase/tests/run.sh
```

Skrip membuat database lokal sekali pakai, memasang stub objek Supabase (`tests/00_supabase_local_stub.sql`),
menerapkan semua migrasi berurutan, lalu menjalankan `tests/10_p0_workflow_and_rls.sql` (73 assertion: alur
masjid → kampanye → minat warga → ISP → assignment → instalasi → aktivasi, plus uji allow/deny RLS dari RBAC §10).
Fixture tes hanya ada di database tes itu. Jangan jalankan skrip ini ke project Supabase.
