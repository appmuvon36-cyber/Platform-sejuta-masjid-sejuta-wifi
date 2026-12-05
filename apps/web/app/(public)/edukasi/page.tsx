'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { BookOpen, FileText, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';

const GUIDES = [
  {
    id: 'g1',
    title: 'Panduan Program',
    subtitle: 'Langkah lengkap mengikuti program dari pengisian minat hingga aktivasi masjid.',
    icon: BookOpen,
  },
  {
    id: 'g2',
    title: 'Materi Edukasi',
    subtitle: 'Manfaat internet sehat dan aman untuk pendidikan jamaah & remaja masjid.',
    icon: Sparkles,
  },
  {
    id: 'g3',
    title: 'Video Sosialisasi',
    subtitle: 'Penjelasan program Sejuta Masjid, Sejuta WiFi dalam ringkasan visual.',
    icon: PlayCircle,
  },
  {
    id: 'g4',
    title: 'Infografis & Kebijakan',
    subtitle: 'Prinsip privasi data pribadi warga, persetujuan terpisah, dan non-kontrak.',
    icon: FileText,
  },
];

export default function EdukasiPage() {
  return (
    <PublicShell title="Edukasi & Panduan" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Edukasi &amp; Panduan
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Pelajari tata cara partisipasi, tata kelola privasi, dan manfaat internet komunitas bagi masjid.
          </p>
        </div>

        <div className="space-y-3">
          {GUIDES.map((g) => {
            const Icon = g.icon;
            return (
              <Link
                key={g.id}
                href={`/edukasi/${g.id}`}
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
                <span className="text-xs font-bold text-[#1769C2] shrink-0">Buka Halaman →</span>
              </Link>
            );
          })}
        </div>

        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
            <span>Butuh jawaban cepat atau ingin membaca 20 artikel program &amp; Ramadhan?</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/artikel" className="text-xs font-bold text-[#15803D] dark:text-emerald-400 hover:underline">
              20 Artikel →
            </Link>
            <Link href="/faq" className="text-xs font-bold text-[#102F60] dark:text-[#56B8E8] hover:underline">
              Halaman FAQ →
            </Link>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
