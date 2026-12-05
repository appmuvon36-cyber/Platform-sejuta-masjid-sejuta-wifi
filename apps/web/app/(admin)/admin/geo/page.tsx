'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { MosqueGoogleMap } from '@/components/maps/MosqueGoogleMap';
import { useApp } from '@/lib/store/AppContext';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function AdminGeoPage() {
  const { mosques, campaigns, geoRegions } = useApp();
  const [tab, setTab] = useState<'PETA' | 'CAKUPAN' | 'ANALISIS'>('PETA');
  const [selectedMosqueId, setSelectedMosqueId] = useState(mosques[0]?.id || 'mosque-al-ikhlas');

  return (
    <AdminShell title="Peta & Jaringan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'PETA', label: 'Peta' },
              { id: 'CAKUPAN', label: 'Cakupan' },
              { id: 'ANALISIS', label: 'Analisis' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'PETA' | 'CAKUPAN' | 'ANALISIS')}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link
            href="/geo/dashboard"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            Buka Portal Geo &amp; Network
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {(tab === 'PETA' || tab === 'CAKUPAN') && (
          <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F]">
            <MosqueGoogleMap
              mosques={mosques}
              campaigns={campaigns}
              selectedMosqueId={selectedMosqueId}
              onSelectMosque={setSelectedMosqueId}
              heightClass="h-72"
            />
            <div className="p-4 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-2 text-xs">
              <p className="font-extrabold text-[#102F60] dark:text-white">Cakupan Internet</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Sangat Baik (≥80%)', color: 'bg-[#15803D]' },
                  { label: 'Baik (60–79%)', color: 'bg-lime-500' },
                  { label: 'Sedang (40–59%)', color: 'bg-[#F59E0B]' },
                  { label: 'Rendah (<40%)', color: 'bg-[#B91C1C]' },
                ].map((leg) => (
                  <span key={leg.label} className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                    <span className={`w-2.5 h-2.5 rounded-full ${leg.color} shrink-0`} />
                    {leg.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'ANALISIS' && (
          <div className="space-y-2.5">
            {geoRegions.map((reg) => (
              <div
                key={reg.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#102F60] dark:text-white">{reg.name}</p>
                  <p className="text-[#5B6474] dark:text-slate-300">
                    {reg.mosqueCount} Masjid • Cakupan {reg.internetCoveragePct}%
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-[#ECFDF5] text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300 font-bold tabular-nums">
                  {reg.priorityTier} • Skor {reg.priorityScore}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
