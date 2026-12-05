'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import {
  Activity,
  BarChart3,
  Building2,
  ChevronRight,
  FileText,
  HandHeart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';

export default function SponsorDashboardPage() {
  const { sponsorOrg, sponsorPrograms, sponsorSession } = useApp();

  const activePrograms = sponsorPrograms.filter((p) => p.status === 'AKTIF').length;
  const totalMosquesSupported = sponsorPrograms.reduce((acc, p) => acc + p.targetMosques, 0);
  const totalFunded = sponsorPrograms.reduce((acc, p) => acc + p.fundingAmountIdr, 0) || 1;
  const totalRealized = sponsorPrograms.reduce((acc, p) => acc + p.realizedAmountIdr, 0);
  const pct = Math.min(100, Math.round((totalRealized / totalFunded) * 100));

  return (
    <SponsorShell>
      <div className="space-y-5">
        <section className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Halo, {sponsorOrg.name} 👋
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            {sponsorSession.roleLabel} • Saldo Dana Terikat Tersedia: <strong className="tabular-nums">{formatIdr(sponsorOrg.availableBalanceIdr)}</strong>
          </p>
        </section>

        {/* 2 KPI Cards (Screen 08) */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {activePrograms}
            </p>
            <p className="text-xs font-semibold">Program Aktif</p>
          </div>
          <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-[#56B8E8] tabular-nums">
              {totalMosquesSupported}
            </p>
            <p className="text-xs font-semibold">Masjid Didukung</p>
          </div>
        </section>

        {/* Total Realisasi (Screen 08) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-bold text-[#5B6474] dark:text-slate-300">
              Total Realisasi
            </span>
            <span className="text-sm font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {pct}%
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
            {formatIdr(250000000)}
          </p>
          <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#10B981]"
              style={{ width: `${pct || 83}%` }}
            />
          </div>
          <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
            Realisasi tercatat per program: {formatIdr(totalRealized)} dari komitmen {formatIdr(totalFunded)}
          </p>
        </section>

        {/* 4 Quick Tiles (Screen 08) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/sponsor/programs', label: 'Program', sub: `${sponsorPrograms.length} program`, icon: HandHeart },
            { href: '/sponsor/monitoring', label: 'Realisasi', sub: 'Progres instalasi', icon: Activity },
            { href: '/sponsor/impact', label: 'Dampak', sub: '250+ rumah tangga', icon: Sparkles },
            { href: '/sponsor/reports', label: 'Laporan', sub: 'Unduh PDF & publikasi', icon: FileText },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center text-center gap-2 hover:border-[#15803D] transition shadow-xs"
              >
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">{tile.label}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{tile.sub}</p>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Matching & Restricted Funds Notice */}
        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#102F60] dark:text-slate-200">
            <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Aturan Dana Terikat:</strong> Alokasi dukungan sponsor hanya dapat diterapkan ke masjid terverifikasi sesuai perjanjian kerja sama dan tidak melebihi saldo komitmen.
            </p>
          </div>
          <Link
            href="/sponsor/matching"
            className="min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Building2 className="w-4 h-4" />
            Matching Masjid
          </Link>
        </section>

        {/* Recent Sponsor Programs */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#15803D]" />
              Program Dukungan Aktif
            </h2>
            <Link href="/sponsor/programs" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
              Lihat Semua →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sponsorPrograms.slice(0, 2).map((prog) => (
              <Link
                key={prog.id}
                href={`/sponsor/programs/${prog.id}`}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prog.imageUrl}
                    alt={prog.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{prog.title}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      {prog.targetMosques} Masjid • {formatIdr(prog.fundingAmountIdr)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </SponsorShell>
  );
}
