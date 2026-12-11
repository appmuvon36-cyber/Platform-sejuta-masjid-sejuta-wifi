# ADR 0009 — Wilayah operasional dihapus

- Status: Accepted
- Tanggal: 2026-12-11
- Sumber: keputusan pemilik produk (Farhan, 2026-12-11: "seharusnya sudah tidak ada wilayah operasional
  program ... mohon dihapus"); melanjutkan ADR 0008. Mengubah PRD/RBAC/DATABASE_SCHEMA v1.1 bagian wilayah
  operasional (`app.regions`, `app.region_areas`, role `regional_operator`, permission `region.manage`,
  penugasan role berlingkup wilayah).

## Konteks

Sejak ADR 0008 warga dari mana pun boleh mendukung masjid mana pun, sehingga pengelompokan provinsi/kota ke
"wilayah operasional" tidak lagi dipakai produk. Namun sistem masih mewajibkannya: masjid tidak bisa
diverifikasi dan kampanye tidak bisa diajukan untuk review sebelum masjid ditetapkan ke wilayah, padahal
belum ada wilayah yang dibuat. UI-nya juga masih tampil di Super Admin (Organisasi) dan Portal Masjid.

## Keputusan

1. Migrasi `20261211000000_remove_operational_regions` menghapus `app.regions`, `app.region_areas`,
   kolom `region_id` di `mosque.mosques`, `sponsor.sponsorships` dan `ads.ad_campaign_placements`, kolom
   `scope_type`/`scope_id` di `app.role_assignments`, fungsi `mosque.region_of` dan `campaign.region_of`,
   role `regional_operator`, permission `region.manage`, dan tipe organisasi `platform_region`.
   Migrasi gagal tegas bila masih ada penugasan role berlingkup wilayah; penugasan `regional_operator`
   (aktif maupun dicabut) dihapus bersama role-nya dan dicatat di audit log.
2. `app.has_permission(text)` hanya menilai grant platform. Semua policy RLS yang dulu memberi argumen
   wilayah dibuat ulang tanpa argumen itu; isi policy lainnya tidak berubah.
3. Pengajuan kampanye hanya mensyaratkan masjid terverifikasi (`MOSQUE_REGION_REQUIRED` dihapus).
   Verifikasi masjid tidak lagi mensyaratkan wilayah.
4. Metrik kesiapan per wilayah diganti metrik per provinsi alamat masjid: `GET /admin/geo/provinces`
   (agregat, tanpa data rumah tangga). Portal Geo memakai `/geo/provinces/{kode}`.
5. Endpoint yang dihapus: `GET /public/regions`, `GET|POST /admin/regions`, `PATCH /admin/regions/{id}`,
   `POST|DELETE /admin/regions/{id}/areas`, `PUT /admin/mosques/{id}/region`, `GET /admin/geo/regions`;
   filter `region_code` di katalog publik, `region_id` di iklan publik, perjanjian sponsor dan slot iklan.
6. Kode wilayah administratif resmi Kemendagri (provinsi sampai kelurahan) tetap dipakai untuk alamat.

## Konsekuensi

- Semua role platform berlaku nasional. Pembatasan per daerah, bila kelak dibutuhkan, harus lewat ADR baru.
- Tipe program sponsor `regional_program` tidak diubah (jenis program sponsor, bukan wilayah operasional).
