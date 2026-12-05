'use client';

import { FaqList } from '@/components/content/FaqList';
import { PublicShell } from '@/components/portal/PublicShell';
import Link from 'next/link';

export default function FaqPage() {
  return (
    <PublicShell title="Pertanyaan Umum (FAQ)" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Pertanyaan Umum (FAQ)
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Jawaban resmi atas pertanyaan seputar mekanisme kampanye, layanan internet, dan privasi data.
          </p>
        </div>

        <FaqList />

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#102F60] dark:text-white">Masih ada pertanyaan lain?</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Tim dukungan kami siap membantu Anda.</p>
          </div>
          <Link
            href="/hubungi"
            className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center"
          >
            Hubungi Kami →
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
