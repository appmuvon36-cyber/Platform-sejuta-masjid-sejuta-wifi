-- 0016c_privacy_notice_v1
-- Processing purposes and privacy notice version 1.0 for the household
-- interest form.
-- Source: MASTER_PRD_v1.1 §6.4-§6.5 (HOU-006, PRI-001..003); DATABASE_SCHEMA
--         v1.1 §10.3, §24; API_CONTRACTS_v1.1 §3.1 (consent keys); UU No. 27
--         Tahun 2022 (Pelindungan Data Pribadi); ADR 0002.
--
-- STATUS: drafted by the platform team at the product owner's request
-- (Farhan, 2026-12-05: "Tidak ada teksnya, langsung buatkan saja teksnya"),
-- pending legal review. Notices are immutable: a reviewed text is published
-- as a new version through privacy.notice.manage and this one is retired.

insert into privacy.processing_purposes
  (purpose_code, name, description, lawful_basis, retention_period, retention_note, required_for_interest)
values
  ('platform_processing',
   'Administrasi program pendaftaran minat',
   'Mencatat minat warga pada kampanye masjid, memeriksa duplikasi dan kelayakan wilayah, menghitung progres '
   || 'kampanye secara agregat, dan menghubungi warga terkait pendaftaran.',
   'consent', interval '24 months',
   'Dihitung sejak kampanye ditutup atau minat ditarik; setelah itu data dihapus atau dianonimkan, kecuali masih '
   || 'diperlukan untuk layanan yang sudah aktif atau diwajibkan hukum.',
   true),
  ('provider_contact_if_assigned',
   'Berbagi data minimum dengan ISP yang ditugaskan',
   'Membagikan data minimum sesuai jenis pekerjaan (kontak; alamat lengkap dan titik lokasi hanya untuk survei atau '
   || 'pemasangan) kepada ISP mitra yang disetujui dan ditugaskan untuk kampanye tersebut.',
   'consent', null,
   'Akses ISP dibatasi waktu dan berakhir otomatis saat pekerjaan selesai, dibatalkan, kedaluwarsa, persetujuan '
   || 'ditarik, atau ISP dinonaktifkan.',
   true),
  ('program_updates',
   'Kabar program (opsional)',
   'Mengirim informasi kampanye dan program Sejuta Masjid, Sejuta WiFi lainnya kepada warga yang menyetujui.',
   'consent', null,
   'Sampai persetujuan ditarik.',
   false);

with notice(body) as (
  select $notice$KEBIJAKAN PRIVASI PENDAFTARAN MINAT WIFI WARGA
Program Sejuta Masjid, Sejuta WiFi - Versi 1.0

1. Siapa kami
Pengelola Platform Sejuta Masjid, Sejuta WiFi ("Platform") adalah pengendali data pribadi untuk pendaftaran minat ini, sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).

2. Data yang kami kumpulkan
- Nama lengkap.
- Nomor telepon (hanya angka). Kami tidak mengirim kode OTP dan tidak memverifikasi nomor secara otomatis, jadi pastikan nomor yang Anda isi benar dan milik Anda atau Anda berwenang memakainya.
- Alamat: provinsi, kabupaten/kota, kecamatan, desa/kelurahan (kode wilayah resmi Kemendagri), kode pos, dan detail alamat.
- Titik lokasi rumah yang Anda tandai di peta Google Maps.
- Kebutuhan koneksi, kanal kontak pilihan, serta preferensi paket atau ISP bila Anda memilihnya.
- Catatan persetujuan Anda: versi kebijakan, waktu, dan kanal pengisian.
Kami tidak meminta KTP, kartu keluarga, agama, suku, atau data sensitif lainnya.

3. Untuk apa data Anda dipakai
a. Administrasi program (wajib). Mencatat minat Anda pada kampanye masjid, memeriksa duplikasi dan kelayakan wilayah, menghitung progres kampanye secara agregat tanpa menampilkan identitas Anda, dan menghubungi Anda terkait pendaftaran ini.
b. Berbagi data minimum dengan ISP yang ditugaskan (wajib). Bila kampanye mencapai target dan Platform menugaskan ISP mitra yang sudah disetujui, ISP tersebut hanya menerima data yang diperlukan untuk jenis pekerjaannya: nama dan nomor telepon untuk menghubungi Anda, serta alamat lengkap dan titik lokasi hanya untuk survei atau pemasangan. Akses ISP dibatasi waktu dan berakhir otomatis saat pekerjaan selesai, dibatalkan, kedaluwarsa, atau ISP dinonaktifkan. Tujuan utama program adalah menghubungkan rumah Anda dengan ISP, sehingga tanpa persetujuan ini pendaftaran tidak dapat diproses.
c. Kabar program (opsional). Informasi kampanye dan program Sejuta Masjid, Sejuta WiFi lainnya. Anda boleh tidak menyetujuinya; pilihan ini tidak memengaruhi pendaftaran Anda.

4. Titik lokasi Google Maps
Titik lokasi dipakai untuk memastikan jangkauan jaringan dan memandu teknisi ke rumah Anda. Titik lokasi dan detail alamat disimpan terenkripsi, tidak ditampilkan kepada publik maupun pengurus masjid, dan hanya dibuka untuk ISP yang ditugaskan pada pekerjaan survei atau pemasangan. Peta disediakan oleh Google; penggunaan peta juga tunduk pada kebijakan privasi Google.

5. Siapa yang dapat melihat data Anda
- Petugas Platform yang berwenang sesuai perannya; setiap akses dicatat.
- ISP yang ditugaskan, sebatas yang dijelaskan pada poin 3b.
- Pengurus masjid hanya melihat jumlah pendaftar, bukan data pribadi Anda.
Kami tidak menjual data pribadi Anda.

6. Keamanan
Data dikirim melalui koneksi terenkripsi. Nama, nomor telepon, detail alamat, dan titik lokasi disimpan terenkripsi. Akses dibatasi berdasarkan peran dan dicatat dalam log audit.

7. Lama penyimpanan
Data pendaftaran disimpan selama kampanye berjalan dan paling lama 24 bulan setelah kampanye ditutup atau setelah Anda menarik minat, lalu dihapus atau dianonimkan, kecuali masih diperlukan untuk layanan yang sudah aktif atau diwajibkan oleh hukum. Catatan persetujuan disimpan sebagai bukti kepatuhan sesuai ketentuan hukum.

8. Hak Anda
Sesuai UU PDP, Anda berhak mendapatkan informasi, mengakses dan memperoleh salinan data, memperbaiki data, menarik persetujuan, meminta penghapusan, mengajukan keberatan, dan mengajukan pengaduan. Menarik persetujuan wajib (poin 3a atau 3b) berarti pendaftaran minat Anda dihentikan. Penarikan tidak memengaruhi pemrosesan yang sah sebelum penarikan. Ajukan permintaan melalui halaman Privasi atau Bantuan di Platform dengan menyebutkan nomor referensi pendaftaran Anda.

9. Bukan langganan
Pendaftaran minat gratis, tidak menimbulkan kewajiban membeli, dan bukan jaminan pemasangan internet.

10. Perubahan kebijakan
Bila kebijakan ini berubah, kami menerbitkan versi baru dan meminta persetujuan ulang bila diperlukan. Versi yang Anda setujui tetap tercatat.$notice$
)
insert into privacy.consent_notices (notice_code, version, locale, content_snapshot, content_sha256, effective_at)
select 'household_interest_privacy', '1.0', 'id-ID', body, encode(sha256(convert_to(body, 'UTF8')), 'hex'), now()
from notice;
