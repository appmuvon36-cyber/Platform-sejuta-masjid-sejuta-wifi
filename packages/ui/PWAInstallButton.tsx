'use client';

import { usePWAInstall } from './usePWAInstall';
import { CheckCircle2, Copy, Download, Share } from 'lucide-react';
import { useState } from 'react';

export function PWAInstallButton({
  label = 'Pasang Aplikasi',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  const { canPromptInstall, isInstalled, browser, promptInstall } = usePWAInstall();
  const [showHelper, setShowHelper] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  // Install straight away where the browser allows it; otherwise show the
  // browser's own install steps (iOS Safari and in-app web views have no
  // install dialog, and Chrome offers it only after a short visit).
  const handleClick = async () => {
    if (isInstalled) return;
    if (canPromptInstall) {
      setShowHelper(false);
      await promptInstall();
    } else {
      setShowHelper(true);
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
        <div className="rounded-xl bg-sky-50 dark:bg-slate-800/80 border border-sky-200 dark:border-slate-700 p-3 text-left text-xs text-[#172033] dark:text-slate-200 leading-relaxed">
          {browser === 'in-app' && (
            <div className="space-y-2">
              <p>
                Aplikasi tidak bisa dipasang dari browser bawaan WhatsApp, Instagram, Facebook, atau TikTok. Salin
                tautan lalu buka di <strong>Google Chrome</strong> (Android) atau <strong>Safari</strong> (iPhone),
                kemudian ketuk tombol ini lagi.
              </p>
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-[#1769C2] dark:text-sky-300 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Tautan disalin' : 'Salin Tautan'}
              </button>
            </div>
          )}
          {browser === 'ios' && (
            <span className="flex items-start gap-2">
              <Share className="w-4 h-4 shrink-0 mt-0.5 text-[#1769C2]" />
              <span>
                Di iPhone/iPad, ketuk ikon <strong>Bagikan (Share)</strong> lalu pilih{' '}
                <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
              </span>
            </span>
          )}
          {browser === 'android' && (
            <p>
              Dialog pemasangan belum tersedia dari Chrome. Tunggu beberapa detik lalu ketuk tombol ini lagi, atau
              buka menu <strong>⋮</strong> di kanan atas dan pilih <strong>Instal aplikasi</strong> /{' '}
              <strong>Tambahkan ke layar utama</strong>. Jika aplikasi sudah terpasang, buka dari layar utama.
            </p>
          )}
          {browser === 'desktop' && (
            <p>
              Dialog pemasangan belum tersedia. Tunggu beberapa detik lalu klik tombol ini lagi, atau klik ikon{' '}
              <strong>Instal</strong> di ujung kanan bilah alamat Chrome/Edge, atau cari opsi <strong>Instal</strong> di menu{' '}
              <strong>⋮</strong>. Firefox belum mendukung pemasangan aplikasi web.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
