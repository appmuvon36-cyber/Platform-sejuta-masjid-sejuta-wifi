# ADR 0015 — Team Official dapat mengedit form kampanye masjid

- Status: Accepted
- Tanggal: 2026-12-12
- Sumber: arahan pemilik produk (Farhan, 2026-12-12): batas pengumpulan minat "BAITUL KHOIR CONNECT" perlu
  diperpanjang karena pengurus tidak memahami isian saat pengajuan, "atau buatkan CRUD di Super Admin untuk
  dapat mengedit Form Kampanye dari Masjid".

## Konteks

Pengurus mengisi batas pengumpulan 12 Desember 2026 12.30 WIB, sehingga kampanye yang baru terbit hari itu
langsung tertutup bagi warga. Pengurus hanya bisa mengedit kampanye berstatus draf atau perlu perbaikan,
dan admin tidak punya form edit. Di database, pemegang `campaign.review`/`campaign.publish` sudah boleh
mengubah isi kampanye pada status apa pun (`campaign.can_edit`), dan target terkunci setelah kampanye
diajukan (`IMMUTABLE_FIELDS`).

## Keputusan

- `PATCH /admin/campaigns/{id}` (izin `campaign.review`, versi optimistis) mengubah judul, ringkasan,
  deskripsi, batas pengumpulan (harus di masa depan) dan target (hanya selama draf/perlu perbaikan, dijaga
  database) pada kampanye yang belum ditutup (bukan batal/ditolak/kedaluwarsa). Audit `campaign.admin_update`
  mencatat kolom yang berubah serta batas dan target lama/baru. Tidak perlu migrasi.
- Modal kampanye di admin menampilkan tombol **Edit Form Kampanye** dan peringatan bila batas pengumpulan
  sudah lewat.
- Form pengurus menjelaskan bahwa batas boleh dikosongkan dan bahwa warga tidak bisa mendaftar setelah batas
  lewat, serta tidak menerima tanggal yang sudah lewat.
- Perbaikan terkait: penolakan dari database (izin 42501 seperti `FORBIDDEN`/`IMMUTABLE_FIELDS`) di dalam
  transaksi kini menjadi 403/409, bukan 503; 503 hanya untuk kegagalan aktivasi peran runtime.
