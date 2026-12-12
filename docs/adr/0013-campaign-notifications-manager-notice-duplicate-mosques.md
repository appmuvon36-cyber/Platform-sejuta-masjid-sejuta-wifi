# ADR 0013 — Notifikasi in-app kampanye & masjid, pemberitahuan privasi pengurus, cegah masjid ganda

- Status: Accepted
- Tanggal: 2026-12-12
- Sumber: arahan pemilik produk (Farhan, 2026-12-12) untuk menindaklanjuti tiga "implementasi selanjutnya"
  dari ADR 0012: teks privasi untuk nomor telepon pengurus, event `campaign.published` yang tertunda di
  outbox, dan "Masjid Al Huda" yang tampak terdaftar dua kali.
- Menyesuaikan: Master PRD v1.1 §6.14 (notifikasi: kampanye terbit, target tercapai, pendaftaran masjid),
  SYSTEM_ARCHITECTURE v1.1 §11 (outbox), UU No. 27/2022 (transparansi pemrosesan data pribadi).

## Konteks

1. **Outbox.** Trigger `campaign.record_campaign_event` menulis `campaign.published` dan
   `campaign.target_reached` ke `integration.outbox_events`, tetapi worker hanya memproses event pemindaian
   dokumen. Platform belum punya penyedia email/WhatsApp, jadi event itu tertunda selamanya (di database live:
   1 event sejak 11 Desember 2026). Notifikasi lain di platform (tiket bantuan, sponsor, keuangan, dokumen
   masjid) sudah ditulis in-app langsung oleh trigger dalam transaksi yang sama.
2. **Privasi.** Pemberitahuan privasi warga versi 2.1 (aktif sejak 9 Desember 2026) sudah menyebut
   OpenStreetMap; "Google Maps" hanya ada di versi 1.0/2.0 yang sudah dipensiunkan dan tetap disimpan sebagai
   bukti persetujuan. Nomor telepon pengurus yang diwajibkan ADR 0012 belum punya pemberitahuan privasi.
3. **Masjid Al Huda.** Dua profil `masjid-al-huda-f9547e` (9 Des) dan `masjid-al-huda-d52da2` (11 Des)
   ternyata dua masjid berbeda: kelurahan berbeda, jalan berbeda, ±1,3 km terpisah, pengurus berbeda. Nama
   "Al Huda" sangat umum. Yang belum ada adalah pencegahan pendaftaran ganda yang sungguhan.

## Keputusan

1. Perubahan status kampanye dan masjid mengirim notifikasi in-app (kategori `system`) dari trigger:
   - kampanye `under_review` → pemegang `campaign.review` ("Kampanye menunggu persetujuan");
   - `published`, `changes_required`, `rejected` → anggota organisasi masjid;
   - `target_reached` → anggota organisasi masjid dan pemegang `campaign.review`;
   - masjid `submitted` → pemegang `mosque.verify` (tautan ke Kontak Pengurus Masjid); `verified`/`rejected`
     → anggota organisasi masjid.
   Pelaku tidak menerima notifikasi atas tindakannya sendiri (perilaku `notify_permission_holders`).
   `campaign.published`/`campaign.target_reached` tidak lagi masuk outbox. Event yang sudah tertunda dikirim
   sebagai notifikasi in-app oleh migrasi lalu ditandai `processed` (`locked_by = in_app_notification`),
   dengan audit `integration.outbox.settle` / `DELIVERED_IN_APP`. Bila kelak ada penyedia email/WhatsApp,
   event outbox ditambahkan kembali bersama worker yang benar-benar mengirimnya.
2. Pemberitahuan privasi `mosque_manager_privacy` versi 1.0 diterbitkan di `privacy.consent_notices`
   (`GET /privacy/notices/mosque-manager`). Formulir nomor telepon pengurus menampilkannya, dan
   `PUT /auth/me/phone` wajib menyertakan `privacy_notice_version` yang berlaku (selain itu
   `NOTICE_VERSION_INVALID`); versi dan id pemberitahuan dicatat di audit `identity.profile.phone_update`.
   Dasar pemrosesan: keikutsertaan masjid dalam program, bukan persetujuan terpisah, jadi tidak ada catatan
   consent baru.
3. Trigger `mosque.reject_nearby_duplicate` menolak masjid baru (atau perubahan nama) bila ada masjid lain
   dengan nama yang sama setelah dinormalisasi (huruf kecil, tanpa spasi/tanda baca) dalam radius 150 m:
   `MOSQUE_ALREADY_REGISTERED` (409). Pengurus kedua diarahkan menghubungi Team Official agar ditambahkan
   sebagai pengurus. Kartu masjid publik menampilkan kelurahan agar masjid bernama sama mudah dibedakan.
   Kedua "Masjid Al Huda" dibiarkan karena keduanya masjid yang sah.

## Konsekuensi

- Pengurus dan Team Official mendapat notifikasi di menu Notifikasi portal masing-masing; outbox tidak lagi
  menumpuk event kampanye yang tidak pernah dikirim.
- Event outbox lain yang belum punya konsumen (`interest.submitted`, `mosque_wifi.*`, `isp.*`,
  `privacy.request.*`) akan tertunda dengan cara yang sama begitu terjadi; ditangani saat fitur terkait aktif.
- Teks pemberitahuan pengurus 1.0 masih menunggu tinjauan hukum, sama seperti pemberitahuan warga 2.1.
- Diterapkan ke Supabase lewat `/mnt/project-files/db/apply_0032_campaign_notifications_manager_notice.sql`.
