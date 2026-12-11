# ADR 0011 — Masjid terverifikasi langsung tampil publik

- Status: Accepted
- Tanggal: 2026-12-11
- Sumber: laporan pemilik produk (Farhan, 2026-12-11): 2 masjid sudah terverifikasi dan 1 kampanye sudah
  terbit, tetapi beranda publik, katalog kampanye dan dashboard Super Admin semuanya menampilkan 0.
  Menegakkan Master PRD v1.1 §7.2 langkah 6 ("Public page displays campaign and valid progress").

## Konteks

`mosque.mosques.public_visibility` bawaannya `false` (DATABASE_SCHEMA v1.1 §6) dan tidak ada langkah yang
menyalakannya saat verifikasi. Hanya pengurus masjid yang bisa menyalakannya lewat "Tampil di Direktori
Publik" di profil masjid. Akibatnya masjid terverifikasi, dan kampanye yang sudah diterbitkan untuknya, tidak
masuk proyeksi publik `analytics.v_mosque_public` / `analytics.v_campaign_progress_public`: katalog masjid dan
kampanye publik kosong, statistik publik 0, dan warga tidak bisa mendukung kampanye. Dashboard Super Admin
memakai statistik publik yang sama sehingga ikut menampilkan 0.

## Keputusan

1. Migrasi `20261211130000_verified_mosques_public`: setiap transisi ke `verified` (dari `under_review` atau
   `suspended`) menyalakan `public_visibility`. Pengurus masjid (atau platform) tetap bisa menyembunyikannya
   setelahnya; penangguhan/penolakan tetap mematikannya.
2. Masjid terverifikasi yang masih tersembunyi saat migrasi dijalankan ditampilkan sekali, masing-masing
   dicatat di `audit.audit_events` (`mosque.profile.update`, reason `VERIFIED_MOSQUE_PUBLIC`).
3. Dashboard dan laporan Super Admin memakai `GET /admin/overview` (tabel dasar di bawah RLS, butuh
   `mosque.read_scoped` dan `campaign.read_scoped`), bukan `GET /public/platform`, sehingga masjid yang
   disembunyikan pengurusnya tetap terhitung. Kelompok status sama dengan metrik provinsi
   (`GET /admin/geo/provinces`).

## Konsekuensi

- Halaman publik, beranda, katalog kampanye, peta dan direktori langsung menampilkan masjid begitu
  diverifikasi, beserta kampanyenya yang sudah terbit.
- Angka publik (`/public/platform`) tetap hanya menghitung masjid yang tampil publik; angka Super Admin
  menghitung semuanya.
