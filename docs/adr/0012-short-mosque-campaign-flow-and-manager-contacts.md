# ADR 0012 — Alur masjid & kampanye satu langkah, nomor telepon pengurus wajib, kontak pengurus untuk Team Official

- Status: Accepted
- Tanggal: 2026-12-12
- Sumber: arahan pemilik produk (Farhan, 2026-12-12): "Tidak ada pengajuan verifikasi, dan saat Ajukan
  Kampanye langsung saja ke proses penerbitan, jadi Super Admin hanya tinggal setujui kampanyenya." Banyak
  pengurus masjid tidak memahami beberapa tombol pengajuan. Onboarding setelah registrasi masjid wajib
  mengisi nomor telepon pengurus, dan nomor serta email akun pengurus harus terlihat di master data Super
  Admin untuk menindaklanjuti pendaftaran, kampanye dan pemasangan.
- Menyesuaikan: Master PRD v1.1 §7.1–§7.2 (urutan registrasi → verifikasi → kampanye → review → terbit),
  API_CONTRACTS v1.1 §4 (`submit-verification`, keputusan `approved`/`published`), RBAC v1.1 §3 (permission
  baru). Keputusan sebelumnya tetap berlaku: tanpa OTP (ADR 0002), data warga hanya di platform (ADR 0003),
  boleh menyetujui pekerjaan sendiri (ADR 0010), masjid terverifikasi langsung publik (ADR 0011).

## Konteks

Sebelumnya pengurus harus: daftar masjid → buka profil → **Ajukan Verifikasi** → menunggu admin
**Mulai Peninjauan** lalu **Verifikasi** → buat kampanye (**Simpan sebagai Draf**) → **Ajukan untuk
Ditinjau** → admin **Setujui** → admin **Terbitkan**. Kampanye yang hanya disimpan sebagai draf tidak pernah
sampai ke admin; modal admin untuk kampanye `draft` hanya menawarkan **Batalkan** (contoh nyata:
"BAITUL KHOIR CONNECT", 12 Desember 2026). Nomor telepon pengurus tidak pernah diminta, dan email akun ada di
`auth.users` yang tidak bisa dibaca API, sehingga Team Official tidak punya cara menghubungi pengurus.

## Keputusan

1. **Registrasi = pengajuan verifikasi.** `POST /mosque/registrations` langsung memindahkan masjid ke
   `submitted` dalam transaksi yang sama. Endpoint `POST /mosques/{id}/submit-verification` dan tombol
   "Ajukan Verifikasi" dihapus. Masjid `draft` yang sudah ada dipindahkan sekali ke `submitted` (diaudit,
   reason `REGISTRATION_IS_SUBMISSION`).
2. **Verifikasi satu keputusan.** Admin memutuskan masjid `submitted` langsung `verified` atau `rejected`
   (transisi baru `submitted → verified/rejected`). Keputusan `under_review` dihapus dari API; status itu hanya
   tersisa untuk baris lama. Masjid yang ditolak tetap bisa diakses pengurusnya (organisasi kembali
   `pending`, bukan `rejected`), dan **menyimpan perbaikan profil otomatis mengirim ulang** ke `submitted`.
3. **Ajukan Kampanye satu langkah.** `POST /mosques/{id}/campaigns` membuat kampanye dan langsung
   memindahkannya ke `under_review` (menunggu persetujuan), juga saat masjid belum terverifikasi (cukup
   `submitted`/`under_review`/`verified`; masjid ditolak/ditangguhkan → `MOSQUE_NOT_ELIGIBLE`). Draf lama atau
   kampanye `changes_required` diajukan dari satu formulir "Simpan & Ajukan Ulang".
4. **Setujui satu tombol.** `POST /admin/campaigns/{id}/approve` (butuh `campaign.review` dan
   `campaign.publish`; `mosque.verify` bila masjid belum terverifikasi) dalam satu transaksi: memverifikasi
   masjid yang masih menunggu, lalu memindahkan kampanye `draft`/`changes_required` → `under_review` →
   `approved` → `published`. Setiap langkah diaudit. Kampanye yang `published` langsung menerima formulir minat
   warga. Keputusan terpisah `approved`/`published` dihapus dari `POST .../decision`; Minta Perbaikan, Tolak,
   Jeda, Lanjutkan dan Batalkan tetap. Basis data tetap menolak `approved`/`published` untuk masjid yang belum
   `verified` (`MOSQUE_NOT_VERIFIED`), jadi tidak ada masjid tak terverifikasi yang tampil publik.
   `campaign_events.occurred_at` kini memakai `clock_timestamp()` agar urutan riwayat dalam satu transaksi
   tetap benar.
5. **Nomor telepon pengurus wajib.** `PUT /auth/me/phone` (angka saja, 8–15 digit, tanpa OTP, diaudit
   `identity.profile.phone_update`) menyimpan nomor di `app.profiles.phone_number`; `GET /auth/me` mengembalikan
   `actor.phone_number`. Portal masjid menampilkan langkah "Lengkapi Nomor Telepon Pengurus" sebelum halaman
   lain selama nomor kosong, dan API menolak pengajuan kampanye oleh pengurus tanpa nomor (`PHONE_REQUIRED`).
   Nomor bisa diubah di Pengaturan portal masjid.
6. **Kontak pengurus untuk Team Official.** Permission baru `mosque.contact.read` (diberikan ke
   `campaign_operator` dan `service_operator`). Fungsi `mosque.manager_contacts(uuid[])` (SECURITY DEFINER,
   memeriksa permission) mengembalikan nama, peran, nomor telepon dan email akun pengurus aktif.
   `GET /admin/mosques/{id}/contacts` dan `GET /admin/mosque-contacts` (daftar tindak lanjut, filter status &
   pencarian) menulis audit `mosque.contact.read` di setiap respons. UI: halaman **Kontak Pengurus Masjid**
   (`/admin/kontak-pengurus`) dan bagian **Kontak Pengurus** di modal verifikasi masjid dan modal kampanye,
   dengan tombol WhatsApp dan tautan email.

## Konsekuensi

- Pengurus cukup: daftar masjid → isi nomor telepon → **Ajukan Kampanye**. Team Official cukup **Setujui**.
- Migrasi `20261212000000_simplified_campaign_flow`; skrip SQL Editor
  `db/apply_0031_simplified_campaign_flow.sql` (file proyek). Sampai skrip itu diterapkan di Supabase, API
  terbaru tidak bisa memverifikasi masjid `submitted` secara langsung, tombol Setujui gagal untuk masjid yang
  belum terverifikasi, pengajuan kampanye masjid yang belum terverifikasi ditolak, dan daftar kontak pengurus
  error (fungsi `mosque.manager_contacts` belum ada).
- Data kontak pengurus adalah data pribadi: hanya untuk tindak lanjut program oleh Team Official, tidak
  dibagikan ke ISP/vendor (sejalan ADR 0003), dan setiap tampilan tercatat di log audit.
- Keputusan terbuka: teks pemberitahuan privasi untuk pengurus masjid (nomor telepon) belum ada; perlu
  ditinjau bersama teks notice warga.
