'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import { GroupedBarChart } from '@/packages/ui/PortalCharts';
import { Download } from 'lucide-react';
import React, { useState } from 'react';

export default function AdminReportsPage() {
  const { showToast } = useApp();
  const [period, setPeriod] = useState('Okt 2026');
  const [tab, setTab] = useState<'RINGKASAN' | 'PROGRAM' | 'KEUANGAN'>('RINGKASAN');

  const chartData = [
    { label: 'Jun', primary: 680, secondary: 520 },
    { label: 'Jul', primary: 920, secondary: 740 },
    { label: 'Agt', primary: 1180, secondary: 980 },
    { label: 'Sep', primary: 1490, secondary: 1320 },
    { label: 'Okt', primary: 1820, secondary: 1820 },
  ];

  return (
    <AdminShell title="Laporan & Analitik" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Periode</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold"
          >
            <option value="Okt 2026">Okt 2026</option>
            <option value="Sep 2026">Sep 2026</option>
            <option value="Tahunan 2026">Tahunan 2026</option>
          </select>
        </div>

        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1 w-full sm:w-auto">
          {[
            { id: 'RINGKASAN', label: 'Ringkasan' },
            { id: 'PROGRAM', label: 'Program' },
            { id: 'KEUANGAN', label: 'Keuangan' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'RINGKASAN' | 'PROGRAM' | 'KEUANGAN')}
              className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
          <div className="py-2 flex justify-between">
            <span className="text-[#5B6474] dark:text-slate-300">Masjid Terlayani</span>
            <span className="font-extrabold text-[#102F60] dark:text-white tabular-nums">
              1.820 <span className="text-[#15803D]">(+12%)</span>
            </span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-[#5B6474] dark:text-slate-300">WiFi Aktif</span>
            <span className="font-extrabold text-[#102F60] dark:text-white tabular-nums">
              1.820 <span className="text-[#15803D]">(+10%)</span>
            </span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-[#5B6474] dark:text-slate-300">Rumah Tangga</span>
            <span className="font-extrabold text-[#102F60] dark:text-white tabular-nums">
              28.400 <span className="text-[#15803D]">(+15%)</span>
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
            Pertumbuhan Ekosistem ({period})
          </h2>
          <GroupedBarChart
            data={chartData}
            primaryLabel="Masjid Terdaftar"
            secondaryLabel="WiFi Aktif"
            primaryColor="#1769C2"
            secondaryColor="#15803D"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            showToast(`Laporan Platform ${period} (PDF) disiapkan untuk diunduh.`);
            if (typeof window !== 'undefined') window.print();
          }}
          className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Unduh Laporan (PDF)
        </button>
      </div>
    </AdminShell>
  );
}
