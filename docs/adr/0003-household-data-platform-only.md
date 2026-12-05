# ADR 0003 — Data warga hanya untuk tim resmi platform, tanpa berbagi ke ISP

- Status: Accepted
- Tanggal: 2026-12-05
- Fase: 03–04 (data household dan consent), menggantikan sebagian ADR 0002 dan alur lead ISP di 0009
- Diputuskan oleh: Farhan (pemilik produk), 2026-12-05

## Konteks

Baseline (MASTER_PRD, RBAC §6.1, DATABASE_SCHEMA §12) mengasumsikan minat warga diteruskan ke ISP yang
ditugaskan sebagai lead, dengan data minimum per jenis pekerjaan (`customer_contact`, `home_installation`,
dan lainnya). Notice privasi v1.0 (ADR 0002) memuat persetujuan wajib `provider_contact_if_assigned`.

Pemilik produk memutuskan: tidak ada transaksi atau pembayaran warga di platform. Warga hanya mengisi form
minat, lalu tim resmi platform menghubungi warga di luar platform (WhatsApp atau telepon). Tidak ada data yang
langsung ke ISP atau vendor lain; semuanya dikelola Super Admin platform.

## Keputusan

Migrasi `20261205002100_households_platform_only.sql`:

1. **Tidak ada jalur data warga ke ISP.** Tabel `dispatch.assignment_leads` dan
   `dispatch.assignment_field_policies`, fungsi `dispatch.issue_job_grant` dan
   `privacy.isp_can_read_household` dihapus. Policy `households`, `household_contacts`, `interest_forms` dan
   alamat household tidak lagi punya cabang ISP. Assignment ISP hanya `mosque_service`, dan service job hanya
   `mosque_installation`.
2. **Grant akses data hanya untuk dokumen** (`mosque_document`, `isp_document`). Grant ke household atau
   interest tidak mungkin dibuat, jadi kolom `consent_record_id` dan trigger pencabutan berbasis consent dihapus.
3. **Pertahanan berlapis:** trigger pada `app.role_permissions` menolak permission `household_interest.*` dan
   `privacy.*` untuk role ber-scope `isp`.
4. **Status minat `contacted`** menggantikan `referred`: dicatat tim platform (permission
   `household_interest.verify` di wilayah kampanye) setelah menghubungi warga, dan tetap dihitung ke target.
   `converted` dan `closed` juga dicatat tim platform.
5. **Notice privasi v2.0** (id-ID): tujuan wajib hanya `platform_processing`, `program_updates` tetap opsional.
   Tujuan `provider_contact_if_assigned` dinonaktifkan dan notice v1.0 di-retire; keduanya tetap ada sebagai
   bukti riwayat. Teks v2.0 menyatakan data tidak dibagikan ke ISP atau vendor, dan persetujuan terpisah akan
   diminta bila kelak pihak lain perlu dilibatkan. Masih draf platform yang menunggu tinjauan hukum.

## Konsekuensi

- Klien form minat mengirim `notice_id` v2.0 dan tidak lagi mengirim `provider_contact_if_assigned`
  (kunci itu kini ditolak sebagai tujuan tidak dikenal).
- Label dan hitungan status di web/API memakai `contacted`, bukan `referred`.
- Halaman master data minat di Super Admin (CRUD, tombol WhatsApp) dibangun di modul admin. Migrasi
  `20261205002200_household_operator.sql` menyediakan role `household_operator` (MFA) dengan permission
  `household_interest.contact`: membaca dan mengoreksi kontak serta alamat warga (tetap terenkripsi; API
  mendekripsi dan mengaudit setiap pembukaan), input minat oleh tim dengan `capture_channel = 'assisted'`
  lewat `household.submit_interest` (rumah tangga tidak ditautkan ke operator), dan hapus sebagai anonimisasi
  `household.anonymize_household(household_id, reason_code)`: kontak dan lokasi persis dihapus, minat aktif
  ditarik, kode wilayah tetap untuk agregat, dicatat di audit, tidak bisa dibatalkan.
- Bila kelak ISP perlu dilibatkan untuk pemasangan rumah, itu keputusan baru dengan persetujuan terpisah dan
  migrasi baru, bukan pembukaan ulang jalur lama.
