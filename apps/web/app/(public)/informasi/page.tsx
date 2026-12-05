'use client';

import { FaqList } from '@/components/content/FaqList';
import { PrivacyNoticeDialog, TermsDialog } from '@/components/content/PolicyDialogs';
import { PublicShell } from '@/components/portal/PublicShell';
import {
  BookOpen,
  FileText,
  HelpCircle,
  Info,
  Mail,
  Newspaper,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function InformasiPage() {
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
              desc: 'Penjelasan tahap pengumpulan minat warga hingga aktivasi WiFi masjid.',
              icon: BookOpen,
              color: 'text-[#15803D] bg-emerald-50 dark:bg-emerald-950/60',
            },
            {
              href: '/artikel',
              title: 'Artikel Program & Ramadhan',
              desc: 'Artikel tentang manfaat WiFi masjid, malam Ramadhan, tadarusan, dan meramaikan masjid.',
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
              desc: 'Jawaban seputar formulir minat, layanan internet, dan pendaftaran pengurus masjid.',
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
            Program Sejuta Masjid, Sejuta WiFi berjalan dengan skema gotong royong: di platform ini hanya dilakukan pengisian formulir minat (tanpa transaksi pembayaran), sedangkan proses pemasangan dan pembayaran internet rumah warga dilakukan di luar platform bersama mitra ISP.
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
              Baca Pemberitahuan Privasi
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
          <FaqList limit={4} showTopics={false} />
        </section>
      </div>

      {termsOpen && <TermsDialog onClose={() => setTermsOpen(false)} />}
      {privacyOpen && <PrivacyNoticeDialog onClose={() => setPrivacyOpen(false)} />}
    </PublicShell>
  );
}
