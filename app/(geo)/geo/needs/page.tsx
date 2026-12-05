'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { DonutGauge } from '@/packages/ui/PortalCharts';
import { Building2, Home, Wifi } from 'lucide-react';
import React, { useState } from 'react';

export default function GeoNeedsPage() {
  const { geoRegions } = useApp();
  const [tab, setTab] = useState<'OVERVIEW' | 'GAP'>('OVERVIEW');
  const [selectedRegionId, setSelectedRegionId] = useState('reg-kab-bogor');
  const focusRegion =
    geoRegions.find((r) => r.id === selectedRegionId) || geoRegions[1] || geoRegions[0];

  return (
    <GeoShell title="Analisis Kebutuhan" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'OVERVIEW', label: 'Overview' },
              { id: 'GAP', label: 'Gap Coverage' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'OVERVIEW' | 'GAP')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={focusRegion.id}
            onChange={(e) => setSelectedRegionId(e.target.value)}
            aria-label="Pilih Wilayah Analisis"
            className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold"
          >
            {geoRegions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <Building2 className="w-5 h-5 text-[#15803D] mx-auto" />
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {focusRegion.mosqueCount}
            </p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Masjid</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <Home className="w-5 h-5 text-[#15803D] mx-auto" />
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {focusRegion.potentialHouseholds.toLocaleString('id-ID')}
            </p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Rumah Tangga</p>
          </div>
        </div>

        {tab === 'OVERVIEW' ? (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Kebutuhan Layanan</h2>
            <div className="flex items-center gap-6">
              <DonutGauge
                centerValue={focusRegion.potentialHouseholds.toLocaleString('id-ID')}
                centerLabel="RT"
                segments={[
                  { label: 'Sudah Terlayani', value: focusRegion.servedPct, color: '#15803D' },
                  { label: 'Berpotensi', value: focusRegion.potentialPct, color: '#F59E0B' },
                  { label: 'Belum Terjangkau', value: focusRegion.uncoveredPct, color: '#DC2626' },
                ]}
              />
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
                    Sudah Terlayani
                  </span>
                  <strong className="tabular-nums">{focusRegion.servedPct}%</strong>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    Berpotensi
                  </span>
                  <strong className="tabular-nums">{focusRegion.potentialPct}%</strong>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                    Belum Terjangkau
                  </span>
                  <strong className="tabular-nums">{focusRegion.uncoveredPct}%</strong>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5">
            {geoRegions.map((r) => (
              <div key={r.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between text-xs">
                <div>
                  <p className="font-bold">{r.name}</p>
                  <p className="text-[#5B6474] dark:text-slate-400">Belum terjangkau {r.uncoveredPct}%</p>
                </div>
                <span className="font-extrabold text-[#B45309] tabular-nums">
                  +{r.estimatedNewPoints} titik baru
                </span>
              </div>
            ))}
          </section>
        )}

        <section className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3 text-xs">
          <Wifi className="w-5 h-5 text-[#15803D] shrink-0" />
          <div>
            <p className="font-extrabold text-[#102F60] dark:text-white">Estimasi kebutuhan</p>
            <p className="text-[#5B6474] dark:text-slate-300 mt-0.5 tabular-nums">
              ± {focusRegion.estimatedNewPoints} titik instalasi baru di wilayah ini.
            </p>
          </div>
        </section>
      </div>
    </GeoShell>
  );
}
