'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { SEED_ARTICLES } from '@/lib/data/articles';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, FileText, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { use } from 'react';

const GUIDES = [
  {
    id: 'g1',
    title: 'Panduan Program',
    subtitle: 'Langkah lengkap mengikuti program dari pengisian minat hingga aktivasi masjid.',
    icon: BookOpen,
    points: [
      'Warga sekitar masjid mengisi formulir minat berlangganan internet rumah berbayar melalui web ini (tanpa transaksi pembayaran di platform).',
      'Setiap permohonan terverifikasi (nomor WhatsApp & titik koordinat) dihitung ke progres 25 minat.',
      'Setelah target tercapai atau formulir tercatat, tim Super Admin dan ISP mitra resmi menghubungi warga untuk proses pemasangan WiFi berbayar di luar platform.',
      'Fasilitas Free WiFi masjid 12 bulan mulai dihitung setelah instalasi & verifikasi aktivasi selesai.',
    ],
    content:
      'Setiap warga dapat mendukung masjid terdekat dengan mengisi formulir minat berlangganan internet rumah berbayar sesuai paket pilihan. Setelah formulir diisi, Super Admin akan menghubungi pendaftar untuk proses pemasangan WiFi berbayar di luar platform sehingga masjid sekitar berpeluang memperoleh fasilitas Free WiFi 12 bulan.',
  },
  {
    id: 'g2',
    title: 'Materi Edukasi',
    subtitle: 'Manfaat internet sehat dan aman untuk pendidikan jamaah & remaja masjid.',
    icon: Sparkles,
    points: [
      'Mendukung kelas tahfidz, belajar bersama pelajar, dan perpustakaan digital masjid.',
      'Memfasilitasi siaran kajian lokal dan komunikasi agenda majelis taklim.',
      'Meningkatkan transparansi administrasi DKM dan jadwal kegiatan harian jamaah.',
    ],
    content:
      'Konektivitas di masjid mendukung kelas tahfidz, perpustakaan digital, siaran kajian lokal, dan pelaporan keuangan serta program DKM yang lebih transparan bagi warga sekitar.',
  },
  {
    id: 'g3',
    title: 'Video Sosialisasi',
    subtitle: 'Penjelasan program Sejuta Masjid, Sejuta WiFi dalam ringkasan visual.',
    icon: PlayCircle,
    points: [
      'Program BUKAN penggalangan donasi uang tunai dari warga maupun jamaah.',
      'Pengurus DKM tidak dibebani penagihan atau penjualan paket internet kepada tetangga.',
      'Seluruh layanan internet rumah tangga ditangani langsung oleh mitra ISP berizin resmi.',
    ],
    content:
      'Sosialisasi kepada pengurus DKM menegaskan bahwa program ini bukan donasi uang tunai dan pengurus masjid tidak perlu mengelola penagihan pelanggan rumah tangga. Peran masjid berfokus pada sosialisasi manfaat dan kesiapan lokasi perangkat.',
  },
  {
    id: 'g4',
    title: 'Infografis & Kebijakan',
    subtitle: 'Prinsip privasi data pribadi warga, persetujuan terpisah, dan non-kontrak.',
    icon: FileText,
    points: [
      'Persetujuan penyampaian data ke ISP dipisahkan secara eksplisit dari informasi pemasaran.',
      'Pemohon dapat meninjau status, memperbaiki alamat, atau menarik minat kapan saja.',
      'Data warga hanya dibagikan secara terbatas untuk validasi cakupan jaringan.',
    ],
    content:
      'Warga memiliki kendali penuh untuk meninjau status pendaftaran lewat kode pelacakan, memperbaiki alamat rumah atau titik lokasi, maupun menarik kembali persetujuan penyampaian data kepada ISP kapan saja tanpa penalti.',
  },
];

export default function EdukasiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const guide = GUIDES.find((g) => g.id === id) || GUIDES[0];
  const Icon = guide.icon;
  const recommendedArticles = SEED_ARTICLES.slice(0, 4);

  return (
    <PublicShell title={guide.title} showBack backHref="/edukasi">
      <article className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-3">
          <Link
            href="/edukasi"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Edukasi &amp; Panduan
          </Link>

          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white leading-tight">
                {guide.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 mt-1">
                {guide.subtitle}
              </p>
            </div>
          </div>
        </div>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 space-y-4 shadow-xs">
          <p className="text-sm sm:text-base text-[#172033] dark:text-slate-200 leading-relaxed">
            {guide.content}
          </p>

          <div className="space-y-2.5 pt-2">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white uppercase tracking-wider">
              Poin Utama
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm text-[#172033] dark:text-slate-200">
              {guide.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
            <span>Ingin membaca 20 artikel lengkap program, Ramadhan, dan manfaat WiFi di masjid?</span>
          </div>
          <Link
            href="/artikel"
            className="min-h-[40px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            Buka 20 Artikel
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">
            Artikel Rekomendasi
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recommendedArticles.map((art) => (
              <Link
                key={art.id}
                href={`/artikel/${art.slug}`}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 hover:border-[#15803D] transition space-y-1"
              >
                <span className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
                  {art.category}
                </span>
                <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white line-clamp-2">
                  {art.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </article>
    </PublicShell>
  );
}
