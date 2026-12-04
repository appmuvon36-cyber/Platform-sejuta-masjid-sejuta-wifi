'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { BookOpen, FileText, PlayCircle, ShieldCheck, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const GUIDES = [
  {
    id: 'g1',
    title: 'Panduan Program',
    subtitle: 'Langkah lengkap mengikuti program dari pengisian minat hingga aktivasi masjid.',
    icon: BookOpen,
    content:
      'Setiap warga dapat mendukung masjid terdekat dengan mengisi formulir minat internet rumah secara gratis. Setelah 25 minat terverifikasi terkumpul, platform melakukan validasi cakupan bersama ISP berizin resmi.',
  },
  {
    id: 'g2',
    title: 'Materi Edukasi',
    subtitle: 'Manfaat internet sehat dan aman untuk pendidikan jamaah & remaja masjid.',
    icon: Sparkles,
    content:
      'Konektivitas di masjid mendukung kelas tahfidz, perpustakaan digital, siaran kajian lokal, dan pelaporan keuangan/program DKM yang lebih transparan.',
  },
  {
    id: 'g3',
    title: 'Video Sosialisasi',
    subtitle: 'Penjelasan program Sejuta Masjid, Sejuta WiFi dalam ringkasan visual.',
    icon: PlayCircle,
    content:
      'Sosialisasi kepada pengurus DKM menegaskan bahwa program ini bukan donasi uang tunai dan pengurus masjid tidak perlu mengelola penagihan pelanggan rumah tangga.',
  },
  {
    id: 'g4',
    title: 'Infografis & Kebijakan',
    subtitle: 'Prinsip privasi data pribadi warga, persetujuan terpisah, dan non-kontrak.',
    icon: FileText,
    content:
      'Warga memiliki kendali penuh untuk meninjau status, memperbaiki alamat, atau menarik kembali persetujuan penyampaian data kepada ISP kapan saja.',
  },
];

export default function EdukasiPage() {
  const [activeGuide, setActiveGuide] = useState<(typeof GUIDES)[number] | null>(null);

  return (
    <PublicShell title="Edukasi & Panduan" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Edukasi & Panduan
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Pelajari tata cara partisipasi, tata kelola privasi, dan manfaat internet komunitas bagi masjid.
          </p>
        </div>

        <div className="space-y-3">
          {GUIDES.map((g) => {
            const Icon = g.icon;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGuide(g)}
                className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-4 hover:border-[#1769C2] transition shadow-xs"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white">
                      {g.title}
                    </h2>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{g.subtitle}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#1769C2] shrink-0">Buka →</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
            <span>Butuh jawaban cepat terkait syarat masjid atau perlindungan data warga?</span>
          </div>
          <Link href="/faq" className="text-xs font-bold text-[#102F60] dark:text-[#56B8E8] hover:underline shrink-0">
            Buka Halaman FAQ →
          </Link>
        </div>
      </div>

      {activeGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">{activeGuide.title}</h3>
              <button type="button" onClick={() => setActiveGuide(null)} className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 font-semibold">{activeGuide.subtitle}</p>
            <p className="text-sm text-[#172033] dark:text-slate-200 leading-relaxed">{activeGuide.content}</p>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
