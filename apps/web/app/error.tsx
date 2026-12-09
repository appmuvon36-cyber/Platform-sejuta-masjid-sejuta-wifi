'use client';

import { ContentErrorPanel } from '@/components/portal/ContentBoundary';
import Link from 'next/link';
import { useEffect } from 'react';

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Halaman gagal ditampilkan', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] text-[#172033] dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-3">
        <ContentErrorPanel onRetry={reset} />
        <Link
          href="/"
          className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs sm:text-sm font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center px-4"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
