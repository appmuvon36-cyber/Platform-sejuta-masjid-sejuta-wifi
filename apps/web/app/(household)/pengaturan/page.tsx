'use client';

import { PrivacyNoticeDialog, TermsDialog } from '@/components/content/PolicyDialogs';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { Moon, Shield, Sun } from 'lucide-react';
import { useState } from 'react';

export default function PengaturanPage() {
  const { theme, setTheme } = useApp();
  const [modalDoc, setModalDoc] = useState<'privacy' | 'terms' | null>(null);

  return (
    <PublicShell title="Pengaturan" showBack backHref="/akun">
      <div className="max-w-2xl mx-auto space-y-5">
        <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Pengaturan &amp; Privasi</h1>

        {/* Tampilan */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
            Tampilan
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`min-h-[48px] rounded-xl border p-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold ${
                theme === 'light'
                  ? 'bg-[#102F60] text-white border-[#102F60]'
                  : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" />
              Terang
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`min-h-[48px] rounded-xl border p-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold ${
                theme === 'dark'
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" />
              Gelap
            </button>
          </div>

        </section>

        {/* Privasi & Data */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-2 shadow-xs">
          <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
            Privasi &amp; Perlindungan Data
          </h2>
          <button
            type="button"
            onClick={() => setModalDoc('privacy')}
            className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] flex items-center justify-between gap-2 text-sm font-semibold text-left"
          >
            <span className="inline-flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#1769C2] shrink-0" />
              Kebijakan Privasi Program
            </span>
            <span className="shrink-0">→</span>
          </button>
          <button
            type="button"
            onClick={() => setModalDoc('terms')}
            className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] flex items-center justify-between gap-2 text-sm font-semibold text-left"
          >
            <span>Syarat &amp; Ketentuan Program</span>
            <span className="shrink-0">→</span>
          </button>
        </section>
      </div>

      {modalDoc === 'privacy' && <PrivacyNoticeDialog onClose={() => setModalDoc(null)} />}
      {modalDoc === 'terms' && <TermsDialog onClose={() => setModalDoc(null)} />}
    </PublicShell>
  );
}
