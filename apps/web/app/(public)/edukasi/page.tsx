'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { PublicShell } from '@/components/portal/PublicShell';
import { HELP_TOPIC_LABELS } from '@/lib/api/contentLabels';
import { useResource } from '@/lib/api/useResource';
import { listHelpArticles } from '@sejuta/api-client';
import { BookOpen, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export default function EdukasiPage() {
  const guides = useResource((signal) => listHelpArticles({ kind: 'guide' }, signal), []);

  return (
    <PublicShell title="Edukasi & Panduan" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Edukasi &amp; Panduan</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Pelajari tata cara partisipasi, tata kelola privasi, dan manfaat internet komunitas bagi masjid.
          </p>
        </div>

        {guides.error ? (
          <ApiErrorPanel error={guides.error} onRetry={guides.reload} />
        ) : !guides.data ? (
          <LoadingPanel label="Memuat panduan..." />
        ) : guides.data.length === 0 ? (
          <EmptyPanel title="Belum ada panduan yang diterbitkan." />
        ) : (
          <div className="space-y-3">
            {guides.data.map((g) => (
              <Link
                key={g.slug}
                href={`/edukasi/${g.slug}`}
                className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-4 hover:border-[#1769C2] transition shadow-xs"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400">{HELP_TOPIC_LABELS[g.topic]}</p>
                    <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white">{g.title}</h2>
                    {g.summary && <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{g.summary}</p>}
                  </div>
                </div>
                <span className="text-xs font-bold text-[#1769C2] shrink-0">Buka →</span>
              </Link>
            ))}
          </div>
        )}

        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
            <span>Butuh jawaban cepat atau ingin membaca artikel program &amp; Ramadhan?</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/artikel" className="text-xs font-bold text-[#15803D] dark:text-emerald-400 hover:underline">
              Artikel →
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
