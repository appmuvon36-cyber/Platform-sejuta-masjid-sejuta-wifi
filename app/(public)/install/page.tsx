'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { PWAInstallButton } from '@/packages/ui/PWAInstallButton';
import { CheckCircle2, Smartphone } from 'lucide-react';
import Link from 'next/link';

export default function InstallPwaPage() {
  return (
    <PublicShell title="Pasang Aplikasi PWA" showBack>
      <div className="max-w-md mx-auto py-4">
        <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-5 shadow-xs">
          <div className="w-20 h-20 rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] mx-auto flex items-center justify-center p-3 border border-[#E2E8F0] dark:border-[#1E3A5F]">
            <img
              src="/logo-icon.png"
              alt="Ikon Aplikasi Sejuta Masjid Sejuta WiFi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">
              Pasang Aplikasi Sejuta Masjid, Sejuta WiFi
            </h1>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Akses lebih cepat, stabil, dan bekerja seperti aplikasi native langsung dari layar utama ponsel Anda.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-left space-y-2.5 text-xs font-semibold">
            {[
              'Akses cepat ke Direktori Masjid & Tracking Status',
              'Ringan, hemat kuota, dan mendukung mode gelap',
              'Dukung kampanye 25 rumah tangga masjid sekitar Anda',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <PWAInstallButton label="Pasang Sekarang" className="w-full" />

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B6474] dark:text-slate-400 hover:underline"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Nanti Saja — Lanjutkan di Browser
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
