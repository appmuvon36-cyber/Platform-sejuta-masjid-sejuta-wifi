import type { ArticleItem } from '@/packages/schemas';

export const SEED_ARTICLES: ArticleItem[] = [
  {
    id: 'art-01',
    slug: 'program-sejuta-masjid-sejuta-wifi-gotong-royong-digital',
    title: 'Program Sejuta Masjid, Sejuta WiFi: Ekosistem Gotong Royong Digital Umat',
    category: 'Program WiFi',
    publishedAt: '4 Des 2026',
    readMinutes: 5,
    author: 'Tim Redaksi Sejuta Masjid',
    imageUrl: '/images/hero_mosque_bogor.jpg',
    excerpt:
      'Mengenal konsep kolaborasi antara masjid, rumah tangga sekitar, ISP mitra resmi, dan sponsor untuk menghadirkan internet sehat secara transparan.',
    highlights: [
      'Bukan penggalangan donasi uang tunai; tanpa transaksi pembayaran di dalam platform.',
      'Target 25 minat rumah tangga berlangganan WiFi berbayar membuka peluang Free WiFi masjid 12 bulan.',
      'Aktivasi resmi hanya dihitung setelah instalasi perangkat dan verifikasi platform selesai.',
    ],
    sections: [
      {
        heading: 'Latar Belakang Gerakan Dari Umat, Untuk Umat',
        body: 'Di era serba digital, masjid memiliki peluang strategis untuk kembali menjadi pusat peradaban, pendidikan, dan pemberdayaan jamaah. Program Sejuta Masjid, Sejuta WiFi hadir menjembatani kebutuhan internet keluarga di sekitar masjid dengan kebutuhan konektivitas fasilitas masjid secara adil dan terukur.',
      },
      {
        heading: 'Skema Gotong Royong Berbasis Permintaan Nyata',
        body: 'Berbeda dari program bantuan satu arah, warga sekitar berpartisipasi secara gotong royong dengan mengisi formulir minat berlangganan internet rumah berbayar sesuai paket yang dipilih. Di dalam platform web ini tidak ada transaksi pembayaran; setelah mengisi formulir, setiap warga yang ingin mendukung masjidnya akan dihubungi oleh Super Admin untuk diproses pemasangan WiFi rumah berbayar di luar platform. Ketika minimal 25 rumah tangga terverifikasi terkumpul, masjid setempat berpeluang menerima fasilitas Free WiFi selama 12 bulan.',
      },
      {
        heading: 'Transparansi dan Perlindungan Data Pemohon',
        body: 'Setiap proses dipantau secara bertahap—mulai dari pengumpulan 25 minat, validasi cakupan ISP, penawaran paket resmi kepada warga tanpa paksaan, hingga verifikasi bukti aktivasi perangkat di masjid.',
      },
    ],
  },
  {
    id: 'art-02',
    slug: 'manfaat-wifi-ada-di-masjid-untuk-pendidikan-jamaah',
    title: 'Manfaat WiFi Ada di Masjid untuk Pendidikan dan Literasi Jamaah',
    category: 'Manfaat Masjid',
    publishedAt: '3 Des 2026',
    readMinutes: 4,
    author: 'Ust. Rahman Hakim',
    imageUrl: '/images/community_mosque_study.jpg',
    excerpt:
      'Bagaimana ketersediaan akses WiFi yang terkelola di masjid mendukung kelas tahfidz, belajar pelajar sekitar, dan akses kitab digital.',
    highlights: [
      'Membantu pelajar mengerjakan tugas sekolah di lingkungan masjid yang aman.',
      'Mendukung materi pembelajaran Al-Quran dan tafsir digital bagi jamaah.',
      'Memperluas akses literasi digital sehat bagi masyarakat sekitar masjid.',
    ],
    sections: [
      {
        heading: 'Masjid sebagai Ruang Belajar Aman Bagi Generasi Muda',
        body: 'Banyak anak sekolah dan mahasiswa di sekitar masjid membutuhkan koneksi internet stabil untuk tugas daring maupun referensi belajar. Kehadiran WiFi masjid menjadikan serambi masjid ruang belajar bersama yang kondusif dan terjaga adabnya.',
      },
      {
        heading: 'Akses Kitab, Terjemahan, dan Kajian Terverifikasi',
        body: 'Para ustadz dan pembina majelis taklim dapat mengakses kitab digital, kamus bahasa Arab, serta materi audio-visual keislaman secara langsung saat sesi pembelajaran berlangsung.',
      },
    ],
  },
  {
    id: 'art-03',
    slug: 'kebersamaan-menuju-setiap-malam-ramadhan-dengan-internet',
    title: 'Kebersamaan Menuju Setiap Malam Ramadhan dengan Internet Positif di Masjid',
    category: 'Ramadhan & Tadarusan',
    publishedAt: '2 Des 2026',
    readMinutes: 5,
    author: 'H. Ahmad Fauzi',
    imageUrl: '/images/mosque_al_ikhlas.jpg',
    excerpt:
      'Menyatukan jadwal tarawih, informasi menu buka bersama, kultum malam, dan koordinasi panitia Ramadhan masjid secara cepat bersama jamaah.',
    highlights: [
      'Publikasi jadwal imam tarawih dan penceramah kultum malam secara real-time.',
      'Koordinasi panitia buka puasa dan sahur bersama lebih teratur tanpa miskomunikasi.',
      'Menghubungkan keluarga perantau dengan suasana malam Ramadhan di masjid kampung.',
    ],
    sections: [
      {
        heading: 'Menghidupkan Malam Ramadhan Secara Terhubung',
        body: 'Setiap malam di bulan Ramadhan selalu dipenuhi aktivitas ibadah mulai dari buka bersama, shalat Tarawih berjamaah, kultum, hingga tadarusan. Dengan fasilitas WiFi di masjid, pengurus DKM dapat menyiarkan kultum malam atau mengunggah jadwal imam harian langsung kepada warga sekitar.',
      },
      {
        heading: 'Sinergi Panitia Takjil dan Jamaah Sekitar',
        body: 'Informasi kebutuhan takjil harian, laporan kas kegiatan Ramadhan, hingga pengumuman qiyamul lail di sepuluh malam terakhir dapat dibagikan secara transparan dan tepat waktu.',
      },
    ],
  },
  {
    id: 'art-04',
    slug: 'manfaat-fasilitas-wifi-untuk-masjid-tata-kelola-dkm',
    title: 'Manfaat Fasilitas WiFi untuk Masjid dalam Tata Kelola DKM Modern',
    category: 'Manfaat Masjid',
    publishedAt: '1 Des 2026',
    readMinutes: 4,
    author: 'Budi Santoso',
    imageUrl: '/images/mosque_at_taqwa.jpg',
    excerpt:
      'Digitalisasi absensi pengurus, pembukuan transparan, pengarsipan surat DKM, hingga layar informasi shalat berbasis koneksi WiFi masjid.',
    highlights: [
      'Mempermudah sinkronisasi laporan kegiatan dan transparansi administrasi DKM.',
      'Mendukung integrasi kalender kegiatan dan dokumentasi arsip pengurus masjid.',
      'Menjalankan layar jadwal shalat dan pengumuman digital tanpa repot tethering pribadi.',
    ],
    sections: [
      {
        heading: 'Administrasi Masjid yang Rapi dan Akuntabel',
        body: 'Pengurus DKM kini tidak perlu bergantung pada kuota pribadi untuk mengelola surat-menyurat, arsip SK pengurus, maupun publikasi kegiatan bulanan. Koneksi WiFi khusus masjid membuat pekerjaan sekretariat DKM jauh lebih efisien.',
      },
      {
        heading: 'Layar Informasi Jamaah Selalu Mutakhir',
        body: 'Jam digital waktu shalat, kalender kajian pekanan, dan pengumuman sosial lingkungan dapat diperbarui secara otomatis melalui jaringan WiFi lokal masjid.',
      },
    ],
  },
  {
    id: 'art-05',
    slug: 'manfaat-wifi-menjelang-ramadhan-persiapan-kegiatan',
    title: 'Manfaat WiFi Menjelang Ramadhan: Persiapan Jadwal, Kajian, dan Tarhib',
    category: 'Ramadhan & Tadarusan',
    publishedAt: '30 Nov 2026',
    readMinutes: 4,
    author: 'Siti Aminah',
    imageUrl: '/images/mosque_nurul_huda.jpg',
    excerpt:
      'Persiapan tarhib Ramadhan, pendataan peserta pesantren kilat, dan pemetaan kebutuhan jamaah jauh lebih mudah dengan dukungan WiFi masjid.',
    highlights: [
      'Pendaftaran online peserta pesantren kilat anak dan remaja masjid.',
      'Rapat koordinasi panitia Ramadhan bersama tokoh warga berjalan lancar.',
      'Penyebaran panduan ibadah menyambut Ramadhan kepada seluruh jamaah.',
    ],
    sections: [
      {
        heading: 'Memulai Persiapan Sejak Bulan Sya’ban',
        body: 'Menjelang datangnya bulan suci Ramadhan, pengurus masjid disibukkan oleh penyusunan panitia Amaliah Ramadhan, jadwal penceramah, dan kegiatan tarhib. Fasilitas WiFi masjid membantu tim panitia melakukan rapat hybrid dan menyusun formulir pendaftaran peserta kegiatan secara rapi.',
      },
      {
        heading: 'Menyambut Jamaah dengan Informasi Jelas',
        body: 'Poster digital tarhib Ramadhan, jadwal imsakiyah wilayah setempat, serta agenda bakti sosial dapat dipersiapkan bersama tim humas masjid langsung dari ruang sekretariat DKM.',
      },
    ],
  },
  {
    id: 'art-06',
    slug: 'manfaat-wifi-menjelang-tadarusan-mushaf-digital-tajwid',
    title: 'Manfaat WiFi Menjelang Tadarusan: Akses Mushaf Digital dan Koreksi Tajwid',
    category: 'Ramadhan & Tadarusan',
    publishedAt: '29 Nov 2026',
    readMinutes: 4,
    author: 'Ust. Rahman Hakim',
    imageUrl: '/images/community_mosque_study.jpg',
    excerpt:
      'Mendukung jamaah tadarusan malam dengan akses audio murattal, aplikasi tajwid, dan pencatatan target khatam Al-Quran kelompok.',
    highlights: [
      'Akses cepat referensi makhraj huruf dan hukum tajwid sebelum tadarusan dimulai.',
      'Pemantauan progres juz harian kelompok tadarus secara kolaboratif.',
      'Membantu jamaah pemula menyimak bacaan qari rujukan untuk perbaikan tilawah.',
    ],
    sections: [
      {
        heading: 'Tadarusan Lebih Khusyuk dan Terarah',
        body: 'Menjelang sesi tadarusan setelah Tarawih, peserta sering memeriksa panjang-pendek bacaan atau arti ayat tertentu. Dengan dukungan WiFi masjid, pembimbing tadarus dapat memutar contoh bacaan tartil atau menampilkan tafsir ringkas secara praktis.',
      },
      {
        heading: 'Kolaborasi Khataman Bersama',
        body: 'Kelompok tadarus bapak-bapak, ibu-ibu, maupun remaja dapat mencatat pembagian juz secara daring sehingga target khatam bersama di akhir Ramadhan tercapai dengan tertib.',
      },
    ],
  },
  {
    id: 'art-07',
    slug: 'meramaikan-masjid-di-era-digital-tarik-generasi-muda',
    title: 'Meramaikan Masjid di Era Digital: Menarik Generasi Muda Kembali ke Rumah Allah',
    category: 'Komunitas',
    publishedAt: '28 Nov 2026',
    readMinutes: 5,
    author: 'Tim Redaksi Sejuta Masjid',
    imageUrl: '/images/hero_mosque_bogor.jpg',
    excerpt:
      'Strategi memadukan kenyamanan fasilitas digital seperti WiFi sehat dengan program kreatif remaja agar masjid selalu makmur sepanjang waktu.',
    highlights: [
      'Menjadikan masjid tempat favorit remaja untuk belajar, diskusi, dan berkarya.',
      'Kombinasi shalat berjamaah, kajian santai, dan ruang kerja bersama berbasis masjid.',
      'Pengelolaan jam akses dan filter internet positif menjaga kekhusyukan ibadah.',
    ],
    sections: [
      {
        heading: 'Masjid yang Ramah Pelajar dan Pemuda',
        body: 'Salah satu cara efektif meramaikan masjid di luar waktu shalat fardhu adalah menghadirkan fasilitas yang relevan dengan kebutuhan pelajar dan mahasiswa, tanpa mengurangi kekhusyukan ruang utama ibadah.',
      },
      {
        heading: 'Zona Belajar Serambi dengan Pengaturan Waktu Cerdas',
        body: 'Dengan pengaturan SSID atau jadwal operasional WiFi di luar jam shalat wajib, remaja dapat memanfaatkan area serambi masjid untuk belajar bersama, lalu langsung bergabung menunaikan shalat berjamaah saat adzan berkumandang.',
      },
    ],
  },
  {
    id: 'art-08',
    slug: 'target-25-rumah-tangga-aktifkan-wifi-masjid-12-bulan',
    title: 'Bagaimana Target 25 Rumah Tangga Mengaktifkan WiFi Masjid Gratis 12 Bulan',
    category: 'Program WiFi',
    publishedAt: '27 Nov 2026',
    readMinutes: 4,
    author: 'Tim Program Nasional',
    imageUrl: '/images/mosque_al_ikhlas.jpg',
    excerpt:
      'Penjelasan langkah demi langkah mengapa ambang batas 25 formulir minat valid menjadi kunci kelayakan infrastruktur internet komunitas.',
    highlights: [
      '25 minat unik membuktikan kebutuhan jaringan nyata di klaster sekitar masjid.',
      'Angka pengajuan mentah dipisahkan dari minat valid untuk menjaga akurasi.',
      'Masa layanan Free WiFi 12 bulan mulai berjalan setelah bukti instalasi diverifikasi.',
    ],
    sections: [
      {
        heading: 'Mengapa Harus 25 Rumah Tangga?',
        body: 'Penarikan kabel fiber optik atau pembangunan titik akses nirkabel membutuhkan kepastian permintaan agar biaya infrastruktur ISP menjadi layak. Dengan terkumpulnya 25 rumah tangga di radius sekitar masjid, mitra ISP resmi dapat memprioritaskan perluasan cakupan ke area tersebut.',
      },
      {
        heading: 'Dari Target Tercapai Menuju Layanan Aktif',
        body: 'Status Target Tercapai belum berarti WiFi langsung menyala. Tim ISP akan melakukan survei teknis, mengirimkan penawaran resmi kepada warga, memasang perangkat di masjid, dan mengirimkan bukti aktivasi untuk diverifikasi oleh platform.',
      },
    ],
  },
  {
    id: 'art-09',
    slug: 'perbedaan-gotong-royong-wifi-dengan-donasi-tunai',
    title: 'Perbedaan Program Gotong Royong WiFi dengan Penggalangan Donasi Tunai',
    category: 'Program WiFi',
    publishedAt: '26 Nov 2026',
    readMinutes: 4,
    author: 'Tim Kepatuhan Program',
    imageUrl: '/images/mosque_at_taqwa.jpg',
    excerpt:
      'Mengapa platform Sejuta Masjid, Sejuta WiFi tidak menghimpun dana sumbangan masyarakat dan tidak memungut biaya pendaftaran apa pun.',
    highlights: [
      'Di platform web ini hanya dilakukan pengisian formulir minat (tanpa transaksi pembayaran).',
      'Tidak ada rekening pengumpulan donasi uang tunai dari publik.',
      'Pemasangan WiFi rumah warga bersifat berbayar di luar platform sesuai paket pilihan.',
    ],
    sections: [
      {
        heading: 'Bukan Penggalangan Dana Publik',
        body: 'Program ini tidak meminta warga menyumbangkan uang donasi tunai. Peran warga adalah bergotong royong menyampaikan minat berlangganan internet rumah berbayar untuk kebutuhan keluarga mereka sendiri sekaligus mendukung masjid memperoleh Free WiFi.',
      },
      {
        heading: 'Transparansi Tanpa Transaksi di Dalam Platform',
        body: 'Di dalam platform web ini hanya tersedia formulir minat tanpa transaksi pembayaran. Setelah mengisi formulir, setiap warga akan dihubungi oleh Super Admin dan mitra untuk proses konfirmasi paket langganan berbayar dan pemasangan WiFi rumah di luar platform.',
      },
    ],
  },
  {
    id: 'art-10',
    slug: 'menjaga-internet-sehat-aman-masjid-selama-ramadhan',
    title: 'Menjaga Internet Sehat dan Aman di Lingkungan Masjid Selama Ramadhan',
    category: 'Ramadhan & Tadarusan',
    publishedAt: '25 Nov 2026',
    readMinutes: 4,
    author: 'Ust. Rahman Hakim',
    imageUrl: '/images/mosque_nurul_huda.jpg',
    excerpt:
      'Praktik terbaik pengurus masjid dalam menerapkan DNS aman, pembatasan bandwidth wajar, dan etika penggunaan internet di rumah ibadah.',
    highlights: [
      'Penerapan DNS filter aman untuk melindungi anak-anak dan remaja dari konten negatif.',
      'Pembatasan kuota/kecepatan per pengguna agar akses belajar tetap merata.',
      'Jeda otomatis saat waktu shalat fardhu dan Tarawih untuk menjaga kekhusyukan.',
    ],
    sections: [
      {
        heading: 'Konektivitas yang Menjaga Adab Rumah Ibadah',
        body: 'Internet di masjid harus diarahkan untuk kebaikan, ilmu, dan silaturahmi. Pengurus teknis DKM bersama ISP mitra dapat mengaktifkan DNS aman dan pengaturan jadwal akses sehingga kenyamanan ibadah berjamaah tetap terjaga.',
      },
      {
        heading: 'Edukasi Literasi Digital bagi Anak dan Orang Tua',
        body: 'Momentum Ramadhan adalah waktu terbaik untuk membiasakan anak-anak menggunakan gawai secara bijak bersama bimbingan orang tua dan remaja masjid.',
      },
    ],
  },
  {
    id: 'art-11',
    slug: 'peran-remaja-masjid-kelola-siaran-kajian-subuh-tarawih',
    title: 'Peran Remaja Masjid Mengelola Siaran Langsung Kajian Subuh dan Tarawih',
    category: 'Komunitas',
    publishedAt: '24 Nov 2026',
    readMinutes: 4,
    author: 'Rendra Wijaya',
    imageUrl: '/images/community_mosque_study.jpg',
    excerpt:
      'Melatih keterampilan multimedia remaja masjid dalam menyiarkan kajian subuh, kultum Tarawih, dan arsip dakwah digital masjid.',
    highlights: [
      'Jamaah lansia yang berhalangan hadir tetap dapat menyimak kajian dari rumah.',
      'Remaja masjid mendapat pelatihan produksi audio-visual dan siaran dakwah positif.',
      'Rekaman kajian tersimpan rapi sebagai arsip ilmu bagi generasi berikutnya.',
    ],
    sections: [
      {
        heading: 'Dakwah Menjangkau Jamaah yang Berhalangan Hadir',
        body: 'Tidak semua jamaah dapat menghadiri kajian subuh atau kultum malam karena faktor usia atau kondisi kesehatan. Dengan koneksi WiFi masjid yang stabil, tim remaja masjid dapat menyiarkan kajian secara langsung agar manfaat ilmu tetap sampai ke rumah warga.',
      },
      {
        heading: 'Kaderisasi Pemuda Masjid Berbasis Teknologi',
        body: 'Keterlibatan remaja dalam mengelola media dakwah menumbuhkan rasa memiliki terhadap masjid dan membekali mereka keterampilan digital yang bermanfaat.',
      },
    ],
  },
  {
    id: 'art-12',
    slug: 'digitalisasi-perpustakaan-masjid-dan-kelas-tahfidz',
    title: 'Digitalisasi Perpustakaan Masjid dan Kelas Tahfidz Berbasis Koneksi WiFi',
    category: 'Manfaat Masjid',
    publishedAt: '23 Nov 2026',
    readMinutes: 4,
    author: 'Siti Aminah',
    imageUrl: '/images/mosque_al_ikhlas.jpg',
    excerpt:
      'Mengubah sudut baca masjid menjadi perpustakaan digital dan ruang kelas setoran hafalan Al-Quran yang terhubung dengan pengajar.',
    highlights: [
      'Katalog buku dan e-book islami dapat diakses melalui QR code di rak baca masjid.',
      'Mendukung evaluasi setoran hafalan santri TPA/TPQ secara terstruktur.',
      'Menghemat biaya pengadaan buku fisik sekaligus memperkaya bahan ajar guru ngaji.',
    ],
    sections: [
      {
        heading: 'Pojok Literasi Masjid yang Modern',
        body: 'Pengunjung masjid dapat memindai kode QR untuk membaca ringkasan fiqih ibadah, kisah teladan sahabat, hingga buku pengetahuan umum anak langsung di perangkat masing-masing melalui WiFi masjid.',
      },
      {
        heading: 'Mendukung Semangat Guru Ngaji dan Santri',
        body: 'Pengajar TPA dapat mengunduh lembar kerja kreatif dan rekaman murottal pembelajaran sehingga suasana belajar membaca Al-Quran terasa menyenangkan.',
      },
    ],
  },
  {
    id: 'art-13',
    slug: 'kolaborasi-tetangga-percepat-perluasan-jaringan-fiber',
    title: 'Kolaborasi Tetangga Sekitar Masjid Mempercepat Perluasan Jaringan Fiber',
    category: 'Komunitas',
    publishedAt: '22 Nov 2026',
    readMinutes: 3,
    author: 'Tim Program Nasional',
    imageUrl: '/images/mosque_at_taqwa.jpg',
    excerpt:
      'Bagaimana kekompakan warga satu RW atau perumahan membantu wilayah yang sebelumnya belum terjangkau fiber optik segera mendapatkan akses.',
    highlights: [
      'Satu tetangga mengajak tetangga lain mempercepat pemenuhan target 25 rumah tangga.',
      'Pemetaan titik rumah membantu ISP merancang jalur ODP terdekat secara efisien.',
      'Manfaat ganda: internet stabil di rumah warga dan WiFi gratis untuk masjid.',
    ],
    sections: [
      {
        heading: 'Dari Grup Warga Menuju Akses Internet Berkualitas',
        body: 'Banyak kawasan perumahan atau perkampungan belum tersentuh jaringan kabel fiber karena penyedia layanan menilai permintaannya masih tersebar. Melalui kampanye berbasis masjid, kebutuhan 25 tetangga dihimpun dalam satu tujuan bersama.',
      },
      {
        heading: 'Semangat Saling Membantu di Lingkungan Tempat Tinggal',
        body: 'Setiap formulir minat yang terverifikasi bukan hanya bermanfaat bagi keluarga pendaftar, tetapi turut membawa fasilitas internet gratis bagi masjid tempat warga beribadah setiap hari.',
      },
    ],
  },
  {
    id: 'art-14',
    slug: 'pemanfaatan-wifi-masjid-informasi-zakat-infaq-transparan',
    title: 'Pemanfaatan WiFi Masjid untuk Informasi Zakat, Infaq, dan Wakaf yang Transparan',
    category: 'Manfaat Masjid',
    publishedAt: '21 Nov 2026',
    readMinutes: 4,
    author: 'Budi Santoso',
    imageUrl: '/images/hero_mosque_bogor.jpg',
    excerpt:
      'Meningkatkan kepercayaan jamaah melalui pencatatan digital penerimaan dan penyaluran zakat fitrah maupun program sosial masjid.',
    highlights: [
      'Pelaporan distribusi paket sembako dan zakat fitrah lebih cepat dan rapi.',
      'Memudahkan koordinasi Unit Pengumpul Zakat (UPZ) masjid menjelang Idul Fitri.',
      'Transparansi laporan bulanan meningkatkan partisipasi kebaikan warga.',
    ],
    sections: [
      {
        heading: 'Kepercayaan Jamaah Berawal dari Keterbukaan',
        body: 'Menjelang akhir Ramadhan, panitia zakat masjid mengelola data muzakki dan mustahik dalam jumlah besar. Kehadiran WiFi masjid membantu panitia melakukan pencatatan terpusat dan mempublikasikan laporan penerimaan serta penyaluran secara terbuka.',
      },
      {
        heading: 'Koordinasi Penyaluran yang Tepat Sasaran',
        body: 'Data warga yang berhak menerima santunan dapat diverifikasi secara tertib bersama RT/RW setempat tanpa terjadi tumpang tindih penyaluran.',
      },
    ],
  },
  {
    id: 'art-15',
    slug: 'mendukung-pekerja-pelajar-sekitar-masjid-ruang-belajar',
    title: 'Mendukung Pekerja dan Pelajar di Sekitar Masjid dengan Ruang Belajar Nyaman',
    category: 'Komunitas',
    publishedAt: '20 Nov 2026',
    readMinutes: 4,
    author: 'Tim Redaksi Sejuta Masjid',
    imageUrl: '/images/mosque_nurul_huda.jpg',
    excerpt:
      'Solusi nyata bagi pelajar dan pekerja lepas yang membutuhkan suasana tenang, bersih, dan terkoneksi internet di lingkungan masjid.',
    highlights: [
      'Mengurangi beban biaya kuota seluler pelajar dari keluarga prasejahtera.',
      'Membuka peluang belajar keterampilan digital dan kursus daring gratis.',
      'Menjaga produktivitas kerja jarak jauh tanpa meninggalkan shalat berjamaah.',
    ],
    sections: [
      {
        heading: 'Akses Setara untuk Belajar dan Berkarya',
        body: 'Tidak semua keluarga memiliki anggaran cukup untuk kuota belajar anak-anak mereka. Teras atau aula belajar masjid yang dilengkapi WiFi gratis menjadi penolong nyata bagi pelajar di sekitar masjid.',
      },
      {
        heading: 'Dekat dengan Waktu Shalat Berjamaah',
        body: 'Bekerja atau belajar di lingkungan masjid membantu menjaga keseimbangan antara aktivitas duniawi dan kedisiplinan menunaikan ibadah tepat waktu.',
      },
    ],
  },
  {
    id: 'art-16',
    slug: 'kesiapan-infrastruktur-masjid-menyambut-itikaf-ramadhan',
    title: 'Kesiapan Infrastruktur Masjid Menyambut Sepuluh Malam Terakhir dan I’tikaf',
    category: 'Ramadhan & Tadarusan',
    publishedAt: '19 Nov 2026',
    readMinutes: 4,
    author: 'H. Ahmad Fauzi',
    imageUrl: '/images/mosque_al_ikhlas.jpg',
    excerpt:
      'Bagaimana pendaftaran jamaah i’tikaf, manajemen sahur, dan keamanan area masjid terbantu oleh jaringan WiFi yang andal.',
    highlights: [
      'Pendaftaran peserta i’tikaf online memudahkan panitia menyiapkan konsumsi sahur.',
      'Kamera pemantau area parkir masjid berjalan stabil sepanjang malam.',
      'Informasi jadwal qiyamul lail dan tadarus subuh tersampaikan rapi ke jamaah.',
    ],
    sections: [
      {
        heading: 'Pengelolaan Sepuluh Malam Terakhir yang Tertib',
        body: 'Pada sepuluh malam terakhir Ramadhan, jumlah jamaah yang bermalam untuk i’tikaf meningkat signifikan. WiFi masjid membantu panitia mendata jumlah peserta sehingga penyediaan sahur dan ruang istirahat tertata baik.',
      },
      {
        heading: 'Keamanan Lingkungan Masjid Tetap Terjaga',
        body: 'Selain menunjang kegiatan ibadah, koneksi internet yang stabil memungkinkan pemantauan kamera keamanan di area parkir kendaraan jamaah pada malam hari.',
      },
    ],
  },
  {
    id: 'art-17',
    slug: 'sinergi-isp-mitra-resmi-dan-pengurus-dkm',
    title: 'Sinergi ISP Mitra Resmi dan Pengurus DKM Demi Layanan Internet Berkualitas',
    category: 'Program WiFi',
    publishedAt: '18 Nov 2026',
    readMinutes: 4,
    author: 'Tim Teknis Platform',
    imageUrl: '/images/community_mosque_study.jpg',
    excerpt:
      'Standar verifikasi legalitas ISP, survei teknis lokasi masjid, hingga pemantauan SLA 12 bulan untuk memastikan jaringan benar-benar aktif.',
    highlights: [
      'Setiap ISP mitra diverifikasi legalitas NIB dan izin penyelenggaraan jasanya.',
      'Pemasangan perangkat di masjid didokumentasikan dan diverifikasi tim platform.',
      'Pengurus DKM memiliki kanal pelaporan cepat jika terjadi kendala koneksi.',
    ],
    sections: [
      {
        heading: 'Jaminan Mitra Resmi dan Berizin',
        body: 'Platform hanya menugaskan penyedia jasa internet yang telah lolos verifikasi legalitas dan memiliki cakupan teknis di wilayah masjid terkait. Hal ini menjamin kualitas jaringan serta keamanan hukum bagi masjid dan warga.',
      },
      {
        heading: 'Verifikasi Berlapis Sebelum Status Aktif',
        body: 'Teknisi ISP mengunggah dokumentasi penempatan perangkat dan hasil uji kecepatan sebelum platform menyetujui status layanan Free WiFi 12 bulan aktif.',
      },
    ],
  },
  {
    id: 'art-18',
    slug: 'perlindungan-privasi-data-warga-pendaftaran-minat',
    title: 'Perlindungan Privasi Data Warga dalam Pendaftaran Minat Internet Rumah',
    category: 'Program WiFi',
    publishedAt: '17 Nov 2026',
    readMinutes: 4,
    author: 'Tim Kepatuhan Program',
    imageUrl: '/images/mosque_at_taqwa.jpg',
    excerpt:
      'Memahami prinsip data minimum, masking identitas, dan hak pemohon untuk menarik kembali persetujuan data kapan saja.',
    highlights: [
      'Tidak perlu unggah KTP atau KK saat mengisi formulir minat.',
      'Pengurus masjid dan publik tidak dapat melihat alamat maupun nomor WhatsApp warga.',
      'Pemohon dapat memperbarui atau menarik persetujuan secara mandiri via halaman lacak.',
    ],
    sections: [
      {
        heading: 'Prinsip Data Minimum Sejak Awal Pendaftaran',
        body: 'Formulir minat hanya meminta informasi yang benar-benar dibutuhkan untuk memvalidasi kelayakan jaringan di rumah Anda: nama, nomor WhatsApp aktif, alamat, dan titik koordinat lokasi.',
      },
      {
        heading: 'Kendali Penuh di Tangan Pemohon',
        body: 'Data pemohon hanya diteruskan kepada ISP mitra yang ditugaskan secara resmi sesuai persetujuan eksplisit Anda, dan Anda selalu dapat menarik kembali izin tersebut kapan pun diperlukan.',
      },
    ],
  },
  {
    id: 'art-19',
    slug: 'menghidupkan-majelis-taklim-dan-pelatihan-umkm-jamaah',
    title: 'Menghidupkan Majelis Taklim Ibu-Ibu dan Pelatihan UMKM Jamaah Lewat Internet',
    category: 'Komunitas',
    publishedAt: '16 Nov 2026',
    readMinutes: 4,
    author: 'Siti Aminah',
    imageUrl: '/images/mosque_nurul_huda.jpg',
    excerpt:
      'Memperkuat kemandirian ekonomi jamaah melalui kelas pemasaran digital, pembukuan usaha rumahan, dan bazar Ramadhan berbasis masjid.',
    highlights: [
      'Pelatihan foto produk dan pemasaran daring untuk pelaku UMKM sekitar masjid.',
      'Komunikasi majelis taklim ibu-ibu dalam menggerakkan bazar takjil dan sembako.',
      'Sinergi pemberdayaan ekonomi umat berpusat dari lingkungan masjid.',
    ],
    sections: [
      {
        heading: 'Masjid sebagai Penggerak Ekonomi Warga',
        body: 'Selain pembinaan rohani, banyak majelis taklim kini aktif membina pelaku usaha mikro di lingkungan masjid. Dengan tersedianya fasilitas WiFi di aula masjid, pelatihan pemasaran online dan pencatatan keuangan usaha dapat digelar secara rutin.',
      },
      {
        heading: 'Mendukung Bazar Ramadhan dan Produk Halal Warga',
        body: 'Promosi produk kuliner dan kerajinan jamaah menjelang Ramadhan serta Idul Fitri dapat disebarluaskan lebih mudah kepada komunitas sekitar.',
      },
    ],
  },
  {
    id: 'art-20',
    slug: 'membangun-pusat-edukasi-keluarga-sakinah-berbasis-konektivitas',
    title: 'Membangun Pusat Edukasi Keluarga Sakinah di Masjid Berbasis Konektivitas',
    category: 'Manfaat Masjid',
    publishedAt: '15 Nov 2026',
    readMinutes: 5,
    author: 'Tim Redaksi Sejuta Masjid',
    imageUrl: '/images/hero_mosque_bogor.jpg',
    excerpt:
      'Menjadikan masjid pusat konsultasi keluarga, parenting islami, dan pembinaan generasi Qurani yang harmonis di era informasi.',
    highlights: [
      'Seminar parenting islami hybrid menjangkau pasangan muda sekitar masjid.',
      'Konsultasi pembinaan keluarga dan bimbingan pra-nikah lebih mudah diakses.',
      'Menyatukan visi masjid ramah anak, ramah lansia, dan ramah keluarga.',
    ],
    sections: [
      {
        heading: 'Menjawab Tantangan Pengasuhan Anak di Era Digital',
        body: 'Orang tua masa kini menghadapi tantangan besar dalam mendampingi anak-anak di tengah derasnya arus informasi. Masjid dengan dukungan konektivitas internet dapat menghadirkan narasumber parenting terpercaya secara daring maupun tatap muka.',
      },
      {
        heading: 'Langkah Nyata Menuju Sejuta Masjid Terhubung',
        body: 'Ketika setiap masjid dan keluarga di sekitarnya saling menguatkan, lahirlah lingkungan masyarakat yang cerdas, rukun, dan makmur dalam naungan rumah Allah.',
      },
    ],
  },
];
