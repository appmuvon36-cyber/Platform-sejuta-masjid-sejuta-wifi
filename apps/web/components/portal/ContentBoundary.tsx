'use client';

import { AlertCircle, RotateCcw } from 'lucide-react';
import { usePathname } from 'next/navigation';
import React from 'react';

interface BoundaryState {
  error: Error | null;
}

class Boundary extends React.Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Konten halaman gagal ditampilkan', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <ContentErrorPanel onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}

/**
 * The error card shown in place of content that failed to render. Shared by
 * the portal content boundary and the route-level error pages.
 */
export function ContentErrorPanel({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-3 shadow-sm">
      <AlertCircle className="w-8 h-8 mx-auto text-red-600 dark:text-red-400" />
      <p className="text-sm font-extrabold text-[#102F60] dark:text-white">Bagian ini gagal ditampilkan</p>
      <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
        Terjadi kesalahan saat menampilkan konten. Menu tetap dapat digunakan. Coba muat ulang bagian ini atau buka halaman lain.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        <RotateCcw className="w-4 h-4" /> Muat Ulang Bagian Ini
      </button>
    </div>
  );
}

/**
 * Keeps a portal's navigation usable when its page content throws while
 * rendering: only the content area shows the error. The boundary resets when
 * the user navigates to another page.
 */
export function ContentBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <Boundary key={pathname}>{children}</Boundary>;
}
