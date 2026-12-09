'use client';

import { usePWAInstall } from './usePWAInstall';
import { CheckCircle2, Download, Share } from 'lucide-react';
import { useState } from 'react';

export function PWAInstallButton({
  label = 'Pasang Aplikasi',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showHelper, setShowHelper] = useState(false);

  // Install straight away where the browser allows it; otherwise explain the
  // browser's own install steps (iOS Safari has no install prompt).
  const handleClick = async () => {
    if (isInstalled) return;
    if (canPromptInstall) {
      setShowHelper(false);
      await promptInstall();
    } else {
      setShowHelper((prev) => !prev);
    }
  };

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 className="w-4 h-4" />
        Aplikasi PWA Terpasang
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm bg-[#15803D] hover:bg-emerald-800 text-white transition shadow-sm ${className}`}
      >
        <Download className="w-4 h-4" />
        {label}
      </button>

      {showHelper && (
        <div className="rounded-xl bg-sky-50 dark:bg-slate-800/80 border border-sky-200 dark:border-slate-700 p-3 text-xs text-[#172033] dark:text-slate-200 leading-relaxed">
          {isIOS ? (
            <span className="flex items-start gap-2">
              <Share className="w-4 h-4 shrink-0 mt-0.5 text-[#1769C2]" />
              Ketuk ikon <strong>Bagikan (Share)</strong> di Safari lalu pilih{' '}
              <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
            </span>
          ) : (
            <span>
              Peramban ini belum menampilkan pemasangan otomatis. Buka menu peramban (ikon titik tiga) lalu pilih{' '}
              <strong>Pasang aplikasi / Install app</strong> atau <strong>Tambahkan ke layar utama</strong>. Untuk
              pemasangan satu ketuk, buka situs ini di Google Chrome, Microsoft Edge, atau Samsung Internet.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
