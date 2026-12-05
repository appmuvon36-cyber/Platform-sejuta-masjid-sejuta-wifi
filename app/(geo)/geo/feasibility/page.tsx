'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { SemicircleGauge } from '@/packages/ui/PortalCharts';
import { CheckCircle2, Info, MapPin, Radio, Users, Wifi } from 'lucide-react';
import React, { useState } from 'react';

export default function GeoFeasibilityPage() {
  const { mosques } = useApp();
  const [selectedId, setSelectedId] = useState(mosques[0]?.id || 'mosque-al-ikhlas');
  const selected = mosques.find((m) => m.id === selectedId) || mosques[0];

  const scoresByIdx: Record<string, { score: number; infra: number; interest: number; isp: number; access: number }> = {
    'mosque-al-ikhlas': { score: 86, infra: 90, interest: 82, isp: 88, access: 84 },
    'mosque-agung-bogor': { score: 91, infra: 94, interest: 89, isp: 92, access: 88 },
    'mosque-at-taqwa': { score: 79, infra: 82, interest: 76, isp: 80, access: 78 },
    'mosque-nurul-huda': { score: 84, infra: 85, interest: 88, isp: 81, access: 82 },
  };

  const metrics = scoresByIdx[selected?.id || 'mosque-al-ikhlas'] || {
    score: 86,
    infra: 90,
    interest: 82,
    isp: 88,
    access: 84,
  };

  return (
    <GeoShell title="Analisis Kelayakan" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <select
          value={selected?.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold text-[#102F60] dark:text-white"
        >
          {mosques.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} — {m.city}
            </option>
          ))}
        </select>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <SemicircleGauge value={metrics.score} label="Skor Kelayakan" />

          <div className="space-y-3 pt-2">
            {[
              { label: 'Infrastruktur', val: metrics.infra, icon: Wifi },
              { label: 'Potensi Minat', val: metrics.interest, icon: Users },
              { label: 'Cakupan ISP', val: metrics.isp, icon: Radio },
              { label: 'Akses Lokasi', val: metrics.access, icon: MapPin },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-2 text-[#102F60] dark:text-white">
                      <Icon className="w-4 h-4 text-[#15803D]" />
                      {row.label}
                    </span>
                    <span className="tabular-nums">{row.val}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                    <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${row.val}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-extrabold text-[#102F60] dark:text-white">Rekomendasi</p>
            <p className="text-[#172033] dark:text-slate-200 leading-relaxed">
              Sangat layak untuk program WiFi Masjid. Estimasi instalasi: 7 – 14 hari setelah target minat tervalidasi &amp; penetapan ISP.
            </p>
          </div>
        </section>

        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2 text-[11px] text-[#5B6474] dark:text-slate-300">
          <Info className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <span>
            Skor kelayakan merupakan indikator perencanaan indikatif, bukan komitmen kontrak otomatis atau jaminan aktivasi.
          </span>
        </div>
      </div>
    </GeoShell>
  );
}
