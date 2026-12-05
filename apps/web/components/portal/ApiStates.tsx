'use client';

import { apiErrorMessage } from '@/lib/api/messages';
import { AlertCircle } from 'lucide-react';

/** Error panel with a retry action, in the portal's card styling. */
export function ApiErrorPanel({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-4 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="space-y-1.5">
        <p>{apiErrorMessage(error, 'Data gagal dimuat.')}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="font-bold underline">
            Coba lagi
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyPanel({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center space-y-2">
      <p className="font-bold text-sm text-[#102F60] dark:text-white">{title}</p>
      {children}
    </div>
  );
}

export function LoadingPanel({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center text-xs text-[#5B6474] dark:text-slate-300" aria-busy="true">
      {label}
    </div>
  );
}

export function LoadMoreButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <div className="flex justify-center">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white disabled:opacity-60"
      >
        {loading ? 'Memuat...' : 'Muat lebih banyak'}
      </button>
    </div>
  );
}
