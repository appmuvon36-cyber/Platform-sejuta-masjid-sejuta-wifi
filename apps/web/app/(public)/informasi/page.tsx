'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import {
  BookOpen,
  ChevronDown,
  FileText,
  HelpCircle,
  Info,
  Mail,
  Newspaper,
  ShieldCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function InformasiPage() {
  const { faqs } = useApp();
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id || null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <PublicShell title="Pusat Informasi" showBack>
      <div className="max-w-3xl mx-auto space-y-5 min-w-0">
        {/* Hero */}
        <section className="rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E] text-white p-5 sm:p-6 shadow-md space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
            <Info className="w-3.5 h-3.5 text-emerald-300" />
            Informasi &amp; Tata Kelola Program
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            Pusat Informasi Sejuta Masjid, Sejuta WiFi
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            Pahami alur kolaborasi komunitas, syarat kepesertaan masjid dan rumah tangga, perlindungan privasi data, serta layanan bantuan resmi program.
          </p>
        </section>

        {/* Tautan Informasi Utama */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              href: '/cara-kerja',
              title: 'Alur & Cara Kerja',
              desc: 'Penjelasan tahap pengumpulan 25 minat warga hingga aktivasi Free WiFi masjid 12 bulan.',
              icon: BookOpen,
              color: 'text-[#15803D] bg-emerald-50 dark:bg-emerald-950/60',
            },
            {
              href: '/artikel',
              title: 'Artikel Program & Ramadhan (20)',
              desc: '20 artikel lengkap tentang manfaat WiFi masjid, malam Ramadhan, tadarusan, dan meramaikan masjid.',
              icon: BookOpen,
              color: 'text-[#15803D] bg-emerald-50 dark:bg-emerald-950/60',
            },
            {
              href: '/berita',
              title: 'Berita & Edukasi',
              desc: 'Kabar terbaru peluncuran wilayah, kisah masjid aktif, dan panduan literasi digital.',
              icon: Newspaper,
              color: 'text-[#1769C2] bg-sky-50 dark:bg-sky-950/60',
            },
            {
              href: '/faq',
              title: 'Pertanyaan Umum (FAQ)',
              desc: 'Jawaban lengkap seputar formulir minat, biaya ISP resmi, dan pendaftaran pengurus masjid.',
              icon: HelpCircle,
              color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60',
            },
            {
              href: '/hubungi',
              title: 'Hubungi Tim Platform',
              desc: 'Kirim tiket bantuan atau pertanyaan kemitraan CSR, sponsorship, dan mitra ISP.',
              icon: Mail,
              color: 'text-[#102F60] dark:text-[#56B8E8] bg-slate-100 dark:bg-[#0F1F3A]',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 hover:border-[#1769C2] transition shadow-xs min-w-0"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">{item.title}</h2>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Dokumen Kebijakan & Privasi (Modal Cards) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <h2 className="text-sm sm:text-base font-extrabold text-[#102F60] dark:text-white">
            Ketentuan Program &amp; Perlindungan Privasi
          </h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Program Sejuta Masjid, Sejuta WiFi berjalan dengan skema gotong royong: di platform ini hanya dilakukan pengisian formulir minat (tanpa transaksi pembayaran), sedangkan proses pemasangan dan pembayaran internet rumah warga dilakukan di luar platform setelah dihubungi Super Admin.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileText className="w-4 h-4 text-[#1769C2] shrink-0" />
              Baca Syarat &amp; Ketentuan
            </button>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              Baca Kebijakan Privasi
            </button>
          </div>
        </section>

        {/* Ringkasan FAQ */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-extrabold text-[#102F60] dark:text-white">
              Pertanyaan yang Sering Diajukan
            </h2>
            <Link href="/faq" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
              Lihat Semua →
            </Link>
          </div>
          {faqs.slice(0, 4).map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div
                key={faq.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="w-full min-h-[48px] px-4 py-3 text-left flex items-center justify-between gap-3"
                >
                  <span className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5B6474] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Modal Syarat & Ketentuan */}
      {termsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#102F60] dark:text-white">
                Syarat &amp; Ketentuan Program
              </h3>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                aria-label="Tutup dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              <p>
                <strong>1. Tanpa Transaksi di Platform &amp; Skema Gotong Royong:</strong> Di dalam platform web ini hanya tersedia pengisian formulir keminatan (tidak ada transaksi pembayaran) dan bukan penggalangan donasi. Pemasangan WiFi rumah untuk warga bersifat berbayar sesuai paket yang dipilih guna mendukung masjidnya memperoleh Free WiFi.
              </p>
              <p>
                <strong>2. Validasi Lokasi &amp; Cakupan ISP:</strong> Titik lokasi rumah dan masjid pada Google Maps digunakan khusus untuk memastikan kelayakan jaringan fiber/nirkabel dari mitra ISP berizin resmi.
              </p>
              <p>
                <strong>3. Aktivasi Free WiFi Masjid:</strong> Fasilitas Free WiFi 12 bulan khusus untuk masjid dihitung sejak tanggal instalasi dan verifikasi aktivasi layanan selesai, setelah target 25 minat warga berlangganan tercapai.
              </p>
              <p>
                <strong>4. Proses Pemasangan Berbayar di Luar Platform:</strong> Setelah mengisi formulir minat, setiap warga akan dihubungi tim Super Admin dan mitra ISP untuk konfirmasi paket berbayar serta jadwal pemasangan WiFi rumah di luar platform.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTermsOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Modal Kebijakan Privasi */}
      {privacyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#102F60] dark:text-white">
                Kebijakan Privasi &amp; Keamanan Data
              </h3>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Tutup dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              <p>
                <strong>1. Prinsip Data Minimum:</strong> Kami tidak meminta unggahan KTP/KK pada tahap formulir minat. Data yang dicatat meliputi nama, nomor WhatsApp aktif, alamat pemasangan, dan koordinat titik lokasi Google Maps.
              </p>
              <p>
                <strong>2. Kerahasiaan terhadap Publik &amp; DKM:</strong> Peta dan direktori publik hanya menampilkan titik lokasi masjid yang telah disetujui. Data pribadi dan titik lokasi rumah tangga warga tidak ditampilkan ke publik ataupun ke pengurus masjid.
              </p>
              <p>
                <strong>3. Integrasi Google Maps:</strong> Aplikasi ini menggunakan layanan Google Maps untuk menampilkan peta masjid serta memvalidasi titik lokasi rumah dan masjid sesuai Ketentuan Pengguna Akhir Google Maps dan Kebijakan Privasi Google.
              </p>
              <p>
                <strong>4. Hak Penarikan Persetujuan:</strong> Pemohon dapat memperbarui titik lokasi atau menarik minat serta mencabut izin akses ISP kapan saja melalui halaman Lacak Status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPrivacyOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-xs font-bold"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
