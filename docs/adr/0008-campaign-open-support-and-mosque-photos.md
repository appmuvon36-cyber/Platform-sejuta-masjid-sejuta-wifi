# ADR 0008 — Dukungan kampanye terbuka se-Indonesia dan foto masjid di formulir kampanye

- Status: Accepted
- Tanggal: 2026-12-09
- Sumber: keputusan pemilik produk (Farhan, 2026-12-09); mengubah aturan area kelayakan kampanye
  (DATABASE_SCHEMA §8, `campaign.campaign_eligibility_areas`)

## Konteks

Setiap kampanye wajib punya area kelayakan, dan formulir minat menolak rumah tangga di luar area itu
(`LOCATION_NOT_ELIGIBLE`). Pemilik produk memutuskan warga dari mana pun di Indonesia boleh mendukung masjid
mana pun. Formulir kampanye juga harus bisa mengunggah foto masjid dan sesuai dengan tampilan publiknya.

## Keputusan

1. Area kelayakan dihapus: tabel `campaign.campaign_eligibility_areas`, fungsi `campaign.address_is_eligible`,
   cek `ELIGIBILITY_AREA_REQUIRED` saat terbit, dan cek wilayah di `household.submit_interest`
   (migrasi `20261209140000_campaign_open_support`). Kode wilayah rumah tetap wajib dan divalidasi untuk
   statistik agregat. Lokasi masjid tetap menentukan wilayah program dan cakupan ISP.
2. Foto kampanye = foto galeri masjid (`content.gallery_items`, alur unggah, moderasi dan penyimpanan yang
   sudah ada). Foto terbaru menjadi sampul kartu kampanye (`cover_image_url`); detail kampanye publik memuat
   sampai 12 foto dan deskripsi. Tabel `campaign.campaign_media` yang tidak pernah dipakai dihapus.
3. Formulir kampanye menampilkan pratinjau kartu publik (komponen yang sama dengan daftar kampanye publik).
   Formulir minat mencari kampanye berdasarkan nama, bukan berdasarkan alamat rumah.

## Konsekuensi

- Endpoint `PUT /campaigns/{id}/eligibility-areas` dan field `eligibility_areas` dihapus dari API.
- Teks ajakan tidak lagi menyebut "warga sekitar".
