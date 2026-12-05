'use client';

import { ArrowRight, LucideIcon } from 'lucide-react';
import Link from 'next/link';

export function PortalSplashScreen({
  portalTitle,
  portalSubtitle,
  badgeLabel,
  ctaHref,
  ctaLabel = 'Masuk ke Portal',
  secondaryHref,
  secondaryLabel,
  icon: Icon,
}: {
  portalTitle: string;
  portalSubtitle: string;
  badgeLabel: string;
  ctaHref: string;
  ctaLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  icon: LucideIcon;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-[#0A234E] via-[#102F60] to-[#15803D] text-white relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(86,184,232,0.22),transparent_55%)] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 p-7 sm:p-8 text-center space-y-6 shadow-2xl">
        <div className="flex flex-col items-center gap-3">
          <div className="w-20 h-20 rounded-2xl bg-white p-2.5 shadow-lg flex items-center justify-center">
            <img
              src="/logo-icon.png"
              alt="Logo Sejuta Masjid Sejuta WiFi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-white/15 text-[#56B8E8] border border-white/15">
            <Icon className="w-3.5 h-3.5" />
            {badgeLabel}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Sejuta Masjid <span className="text-[#56B8E8]">Sejuta WiFi</span>
          </h1>
          <p className="text-base font-bold text-emerald-200">{portalTitle}</p>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{portalSubtitle}</p>
        </div>

        <div className="space-y-2.5 pt-2">
          <Link
            href={ctaHref}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#15803D] hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg transition"
          >
            {ctaLabel}
            <ArrowRight className="w-4 h-4" />
          </Link>

          {secondaryHref && secondaryLabel && (
            <Link
              href={secondaryHref}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/20 text-white font-semibold text-xs inline-flex items-center justify-center transition"
            >
              {secondaryLabel}
            </Link>
          )}

          <Link
            href="/"
            className="block pt-1 text-xs font-semibold text-slate-300 hover:text-white underline-offset-4 hover:underline"
          >
            ← Kembali ke Portal Publik
          </Link>
        </div>
      </div>
    </div>
  );
}
