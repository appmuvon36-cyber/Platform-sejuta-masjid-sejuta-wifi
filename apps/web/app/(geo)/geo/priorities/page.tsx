'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

export default function GeoPrioritiesPage() {
  const { geoRegions } = useApp();
  const [tab, setTab] = useState<'PRIORITAS' | 'POTENSI' | 'KEBUTUHAN'>('PRIORITAS');

  const sorted = useMemo(() => {
    const copy = [...geoRegions];
    if (tab === 'POTENSI') return copy.sort((a, b) => b.potentialHouseholds - a.potentialHouseholds);
    if (tab === 'KEBUTUHAN') return copy.sort((a, b) => b.estimatedNewPoints - a.estimatedNewPoints);
    return copy.sort((a, b) => b.priorityScore - a.priorityScore);
  }, [geoRegions, tab]);

  const tierTone = (tier: 'P1' | 'P2' | 'P3') => {
    if (tier === 'P1') return 'bg-[#DC2626] text-white';
    if (tier === 'P2') return 'bg-[#F59E0B] text-white';
    return 'bg-[#FBBF24] text-[#102F60]';
  };

  return (
    <GeoShell title="Potensi & Prioritas" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {[
            { id: 'PRIORITAS', label: 'Prioritas' },
            { id: 'POTENSI', label: 'Potensi' },
            { id: 'KEBUTUHAN', label: 'Kebutuhan' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'PRIORITAS' | 'POTENSI' | 'KEBUTUHAN')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {sorted.map((reg) => (
            <Link
              key={reg.id}
              href={`/geo/regions/${reg.id}`}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${tierTone(
                    reg.priorityTier
                  )}`}
                >
                  {reg.priorityTier}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{reg.name}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                    {reg.mosqueCount} Masjid • {reg.potentialHouseholds.toLocaleString('id-ID')} RT
                  </p>
                  <p className="text-xs font-bold text-[#15803D] dark:text-emerald-400 tabular-nums mt-0.5">
                    {tab === 'KEBUTUHAN'
                      ? `Estimasi: +${reg.estimatedNewPoints} titik baru`
                      : `Skor: ${reg.priorityScore}%`}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
            </Link>
          ))}
        </div>
      </div>
    </GeoShell>
  );
}
