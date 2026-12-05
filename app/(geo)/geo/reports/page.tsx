'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { AreaTrendChart, GroupedBarChart } from '@/packages/ui/PortalCharts';
import { CheckCircle2, FileSpreadsheet, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function GeoReportsPage() {
  const { geoRegions } = useApp();
  const [tab, setTab] = useState<'RINGKASAN' | 'TREN' | 'EKSPOR'>('RINGKASAN');

  return (
    <GeoShell title="Laporan & Insight" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {[
            { id: 'RINGKASAN', label: 'Ringkasan' },
            { id: 'TREN', label: 'Tren' },
            { id: 'EKSPOR', label: 'Ekspor' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'RINGKASAN' | 'TREN' | 'EKSPOR')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'RINGKASAN' && (
          <>
            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Realisasi Program</h2>
              <GroupedBarChart
                primaryLabel="Target"
                secondaryLabel="Realisasi"
                primaryColor="#56B8E8"
                secondaryColor="#15803D"
                data={[
                  { label: 'Jul', primary: 20, secondary: 16 },
                  { label: 'Agt', primary: 40, secondary: 32 },
                  { label: 'Sep', primary: 55, secondary: 44 },
                  { label: 'Okt', primary: 70, secondary: 58 },
                  { label: 'Nov', primary: 95, secondary: 82 },
                ]}
              />
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Insight Utama</h3>
              {[
                'Realisasi naik 34% vs bulan lalu.',
                'Cakupan internet wilayah prioritas 78%.',
                '72 masjid siap untuk program tahap 2.',
              ].map((ins) => (
                <p key={ins} className="flex items-start gap-2 text-[#172033] dark:text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>{ins}</span>
                </p>
              ))}
            </section>
          </>
        )}

        {tab === 'TREN' && (
          <>
            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
                  Tren Pertumbuhan Cakupan Kuartal IV
                </h2>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] tabular-nums">
                  <TrendingUp className="w-4 h-4" /> +14,2% QoQ
                </span>
              </div>
              <AreaTrendChart
                points={[52, 58, 64, 71, 78, 84]}
                labels={['Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov']}
              />
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">
                Delta Pertumbuhan per Wilayah
              </h3>
              {geoRegions.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-[#102F60] dark:text-white">{r.name}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                      Cakupan saat ini {r.internetCoveragePct}% • {r.activePrograms} program
                    </p>
                  </div>
                  <span className="font-extrabold text-[#15803D] tabular-nums">
                    +{Math.max(4, Math.round(r.priorityScore / 8))}% QoQ
                  </span>
                </div>
              ))}
            </section>
          </>
        )}

        {tab === 'EKSPOR' && (
          <div className="space-y-3">
            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 text-xs">
              <div className="flex items-center gap-2.5 font-extrabold text-[#102F60] dark:text-white">
                <FileSpreadsheet className="w-5 h-5 text-[#15803D]" />
                Paket Dataset Agregat Non-PII Siap Ekspor
              </div>
              <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
                Dataset mencakup skor prioritas wilayah, persentase cakupan jaringan ISP, jumlah masjid terverifikasi, serta estimasi titik kebutuhan baru tanpa menyertakan data pribadi warga.
              </p>
            </section>
            <Link
              href="/geo/export"
              className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center"
            >
              Buka Halaman Ekspor Dataset →
            </Link>
          </div>
        )}
      </div>
    </GeoShell>
  );
}
