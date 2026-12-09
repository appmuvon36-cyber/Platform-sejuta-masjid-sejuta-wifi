-- Privacy notice 2.1 for household interests (ADR 0007). Notice 2.0 named
-- Google Maps as the map provider; the web app now uses OpenStreetMap data
-- (OpenFreeMap tiles, Nominatim place search through the platform server).
-- 2.1 also names the required paid program package (ADR 0006) and states, in
-- line with the interest form's submit agreement, that the household agrees to
-- be contacted for a paid installation arranged outside the platform.
-- Notice 2.0 is retired (kept for consent history). Rerunnable.

update privacy.consent_notices set retired_at = clock_timestamp()
 where notice_code = 'household_interest_privacy' and version = '2.0' and locale = 'id-ID' and retired_at is null
   and not exists (select 1 from privacy.consent_notices
                    where notice_code = 'household_interest_privacy' and version = '2.1' and locale = 'id-ID');

with notice(body) as (
  select $notice$KEBIJAKAN PRIVASI PENDAFTARAN MINAT WIFI WARGA
Program Sejuta Masjid, Sejuta WiFi - Versi 2.1

1. Siapa kami
Pengelola Platform Sejuta Masjid, Sejuta WiFi ("Platform") adalah pengendali data pribadi untuk pendaftaran minat ini, sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).

2. Data yang kami kumpulkan
- Nama lengkap.
- Nomor telepon (hanya angka). Kami tidak mengirim kode OTP dan tidak memverifikasi nomor secara otomatis, jadi pastikan nomor yang Anda isi benar dan milik Anda atau Anda berwenang memakainya.
- Alamat: provinsi, kabupaten/kota, kecamatan, desa/kelurahan (kode wilayah resmi Kemendagri), kode pos, dan detail alamat.
- Titik lokasi rumah yang Anda tandai di peta.
- Paket internet rumah berbayar yang Anda pilih, kebutuhan koneksi, dan kanal kontak pilihan.
- Catatan persetujuan Anda: versi kebijakan, waktu, dan kanal pengisian.
Kami tidak meminta KTP, kartu keluarga, agama, suku, atau data sensitif lainnya.

3. Untuk apa data Anda dipakai
a. Administrasi program (wajib). Mencatat minat Anda pada kampanye masjid, memeriksa duplikasi dan kelayakan wilayah, menghitung progres kampanye secara agregat tanpa menampilkan identitas Anda, dan menindaklanjuti pendaftaran Anda.
b. Kabar program (opsional). Informasi kampanye dan program Sejuta Masjid, Sejuta WiFi lainnya. Anda boleh tidak menyetujuinya; pilihan ini tidak memengaruhi pendaftaran Anda.

4. Siapa yang menghubungi Anda
Pendaftaran minat tidak melibatkan transaksi atau pembayaran di Platform. Tim resmi Platform (Team Official Sejuta Masjid Sejuta Wifi) akan menghubungi Anda melalui WhatsApp atau telepon, sesuai kanal kontak pilihan Anda, untuk menindaklanjuti pendaftaran. Kami tidak akan pernah meminta kata sandi, kode OTP, atau pembayaran melalui Platform.

5. Siapa yang dapat melihat data Anda
- Hanya tim resmi Platform yang berwenang sesuai perannya; setiap akses dicatat.
- Pengurus masjid hanya melihat jumlah pendaftar, bukan data pribadi Anda.
- Data pribadi Anda tidak dibagikan kepada ISP, vendor, atau pihak lain. Bila di kemudian hari diperlukan keterlibatan pihak lain, kami akan meminta persetujuan Anda terlebih dahulu secara terpisah.
Kami tidak menjual data pribadi Anda.

6. Titik lokasi dan peta
Titik lokasi dipakai untuk memastikan kelayakan wilayah dan jangkauan program. Titik lokasi dan detail alamat disimpan terenkripsi dan hanya dapat dibuka oleh tim resmi Platform yang berwenang.
Peta ditampilkan dari data OpenStreetMap melalui layanan OpenFreeMap. Browser Anda mengunduh gambar peta langsung dari penyedia tersebut, sehingga penyedia peta dapat mengetahui alamat IP Anda dan area peta yang Anda tampilkan, tetapi tidak menerima titik yang Anda tandai.
Bila Anda memakai kolom pencarian lokasi, teks pencarian dikirim melalui server Platform ke layanan pencarian OpenStreetMap (Nominatim) tanpa alamat IP Anda. Jangan mengetik nomor rumah, nama, atau data pribadi lain di kolom pencarian.

7. Keamanan
Data dikirim melalui koneksi terenkripsi. Nama, nomor telepon, detail alamat, dan titik lokasi disimpan terenkripsi. Akses dibatasi berdasarkan peran dan dicatat dalam log audit.

8. Lama penyimpanan
Data pendaftaran disimpan selama kampanye berjalan dan paling lama 24 bulan setelah kampanye ditutup atau setelah Anda menarik minat, lalu dihapus atau dianonimkan, kecuali masih diperlukan untuk layanan yang sudah aktif atau diwajibkan oleh hukum. Catatan persetujuan disimpan sebagai bukti kepatuhan sesuai ketentuan hukum.

9. Hak Anda
Sesuai UU PDP, Anda berhak mendapatkan informasi, mengakses dan memperoleh salinan data, memperbaiki data, menarik persetujuan, meminta penghapusan, mengajukan keberatan, dan mengajukan pengaduan. Menarik persetujuan wajib (poin 3a) berarti pendaftaran minat Anda dihentikan. Penarikan tidak memengaruhi pemrosesan yang sah sebelum penarikan. Ajukan permintaan melalui halaman Privasi atau Bantuan di Platform dengan menyebutkan nomor referensi pendaftaran Anda.

10. Paket berbayar dan bukan kontrak langganan
Pendaftaran minat gratis dan bukan kontrak berlangganan. Dengan mendaftar, Anda bersedia dihubungi tim resmi Platform untuk proses pemasangan internet rumah berbayar sesuai paket yang Anda pilih, guna mendukung masjid mendapatkan Free WiFi. Biaya, kontrak, dan pemasangan disepakati langsung bersama tim resmi di luar Platform; tidak ada pembayaran melalui Platform. Pendaftaran bukan jaminan pemasangan internet.

11. Perubahan kebijakan
Bila kebijakan ini berubah, kami menerbitkan versi baru dan meminta persetujuan ulang bila diperlukan. Versi yang Anda setujui tetap tercatat.$notice$
)
insert into privacy.consent_notices (notice_code, version, locale, content_snapshot, content_sha256, effective_at)
select 'household_interest_privacy', '2.1', 'id-ID', body, encode(sha256(convert_to(body, 'UTF8')), 'hex'), now()
  from notice
 where not exists (select 1 from privacy.consent_notices
                    where notice_code = 'household_interest_privacy' and version = '2.1' and locale = 'id-ID');
