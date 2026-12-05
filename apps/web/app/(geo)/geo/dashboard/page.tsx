'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { Building2, ChevronRight, Compass, Home, Map, Radio, Target } from 'lucide-react';
import Link from 'next/link';

export default function GeoDashboardPage() {
  const { geoRegions } = useApp();

  return (
    <GeoShell title="Geo & Network" showBack backHref="/">
      <div className="space-y-5">
        <section className="space-y-1">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
            Ringkasan Nasional
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Pemetaan kesiapan wilayah, cakupan ISP, dan prioritas ekspansi masjid Indonesia.
          </p>
        </section>

        {/* 4 KPI Cards (Screen 03) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <Building2 className="w-5 h-5 text-[#15803D] mx-auto" />
            <p className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              7.200
            </p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Masjid Terdaftar</p>
          </div>
          <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <Home className="w-5 h-5 text-[#1769C2] mx-auto" />
            <p className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              1,8 Juta
            </p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Rumah Tangga Potensial</p>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <Radio className="w-5 h-5 text-[#15803D] mx-auto" />
            <p className="text-xl sm:text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              78%
            </p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Cakupan Internet</p>
          </div>
          <div className="rounded-2xl bg-[#FEF3C7] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 text-center space-y-1">
            <Target className="w-5 h-5 text-[#B45309] mx-auto" />
            <p className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              5.320
            </p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Wilayah Prioritas</p>
          </div>
        </section>

        {/* Indonesia Overview Banner + CTA (Screen 03) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs">
          <div className="rounded-2xl bg-gradient-to-br from-[#EBF5FB] via-white to-emerald-50 dark:from-[#0F1F3A] dark:via-[#142646] dark:to-emerald-950/30 border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#102F60] dark:text-white">
                <Compass className="w-4 h-4 text-[#15803D]" />
                Klaster Sebaran Nusantara (Agresi Regional)
              </span>
              <span className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
                38 Provinsi • Data Agregat
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { pulau: 'Jawa', masjid: '4.180 Masjid', cov: '84%' },
                { pulau: 'Sumatera', masjid: '1.420 Masjid', cov: '74%' },
                { pulau: 'Kalimantan', masjid: '690 Masjid', cov: '68%' },
                { pulau: 'Sulawesi & Timur', masjid: '910 Masjid', cov: '65%' },
              ].map((item) => (
                <div
                  key={item.pulau}
                  className="p-3 rounded-xl bg-white/90 dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs"
                >
                  <p className="font-extrabold text-[#102F60] dark:text-white">{item.pulau}</p>
                  <p className="text-[#5B6474] dark:text-slate-300 tabular-nums mt-0.5">{item.masjid}</p>
                  <p className="text-[#15803D] dark:text-emerald-400 font-bold tabular-nums mt-0.5">
                    Cakupan {item.cov}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <Link
            href="/geo/map"
            className="w-full min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between text-xs sm:text-sm font-extrabold text-[#102F60] dark:text-white hover:border-[#15803D]"
          >
            <span className="inline-flex items-center gap-2">
              <Map className="w-4 h-4 text-[#15803D]" />
              Sebaran Masjid (Indonesia)
            </span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </section>

        {/* Quick Intel Links */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/geo/coverage', label: 'Cakupan Jaringan', sub: 'Internet, Fiber & ISP' },
            { href: '/geo/feasibility', label: 'Analisis Kelayakan', sub: 'Skor kesiapan masjid' },
            { href: '/geo/isp-comparison', label: 'Perbandingan ISP', sub: 'Kecepatan & jangkauan' },
            { href: '/geo/export', label: 'Ekspor Data', sub: 'Unduh dataset non-PII' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#15803D] transition space-y-1"
            >
              <p className="text-xs font-extrabold text-[#102F60] dark:text-white">{item.label}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.sub}</p>
            </Link>
          ))}
        </section>

        {/* Top Priority Regions */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Wilayah Prioritas Teratas</h2>
            <Link href="/geo/priorities" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
              Semua Prioritas →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {geoRegions.slice(0, 2).map((reg) => (
              <Link
                key={reg.id}
                href={`/geo/regions/${reg.id}`}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D]"
              >
                <div>
                  <span className="text-[11px] font-extrabold text-[#B91C1C] bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded-md">
                    {reg.priorityTier} • Skor {reg.priorityScore}%
                  </span>
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white mt-1.5">{reg.name}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                    {reg.mosqueCount} Masjid • {reg.potentialHouseholds.toLocaleString('id-ID')} RT
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474]" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </GeoShell>
  );
}
