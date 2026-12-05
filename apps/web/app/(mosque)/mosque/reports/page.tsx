'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { Download, Printer } from 'lucide-react';
import { useState } from 'react';

export default function MosqueReportsPage() {
  const { mosques, campaigns, interests, mosqueSession, showToast } = useApp();
  const [period, setPeriod] = useState('Okt – Des 2026');
  const mosque = mosques.find((m) => m.id === mosqueSession.mosqueId) || mosques[0];
  const campaign = campaigns.find((c) => c.mosqueId === mosque.id) || campaigns[0];

  const scoped = interests.filter((i) => i.mosqueId === mosque.id);
  const verified = campaign.validInterestsCount;
  const totalRaw = Math.max(campaign.rawSubmissionsCount, scoped.length);
  const inProcess = Math.max(0, totalRaw - verified);
  const rejected = scoped.filter((i) => i.status === 'DITOLAK').length;

  const monthlyTrend = [
    { label: 'M1', value: Math.max(2, Math.round(verified * 0.2)) },
    { label: 'M2', value: Math.max(4, Math.round(verified * 0.45)) },
    { label: 'M3', value: Math.max(6, Math.round(verified * 0.75)) },
    { label: 'M4', value: verified },
  ];

  const handleExportCsv = () => {
    const csvRows = [
      ['Masjid', 'Periode', 'Total Minat Masuk', 'Terverifikasi Valid', 'Target', 'Status Kampanye'],
      [
        mosque.name,
        period,
        String(totalRaw),
        String(verified),
        String(campaign.targetValidInterests),
        campaign.status,
      ],
    ];
    const csv = csvRows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-agregat-${mosque.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan agregat tanpa data pribadi berhasil diunduh (CSV).');
  };

  return (
    <MosqueShell title="Laporan & Statistik" showBack>
      <div className="max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">Laporan Agregat Kampanye</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Ekspor hanya memuat angka agregat terverifikasi tanpa data pribadi warga.
            </p>
          </div>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="w-full sm:w-auto min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 text-xs font-bold"
          >
            <option>Okt – Des 2026</option>
            <option>Jul – Sep 2026</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">{totalRaw}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">Total Minat</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
            <p className="text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">{verified}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">Terverifikasi</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
            <p className="text-2xl font-extrabold text-[#B45309] dark:text-amber-400 tabular-nums">{inProcess}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">Proses</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
            <p className="text-2xl font-extrabold text-[#B91C1C] dark:text-red-400 tabular-nums">{rejected}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">Ditolak</p>
          </div>
        </div>

        {/* Tren Pendaftaran Bar Visualization */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Tren Pendaftaran Minat Valid</h2>
          <div className="grid grid-cols-4 gap-4 items-end h-44 pt-4">
            {monthlyTrend.map((bar) => {
              const heightPct = Math.min(100, Math.round((bar.value / 25) * 100));
              return (
                <div key={bar.label} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-[#15803D] dark:text-emerald-400 tabular-nums">
                    {bar.value}
                  </span>
                  <div className="w-full max-w-[48px] bg-slate-100 dark:bg-slate-800 rounded-t-xl h-full flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-[#102F60] to-[#15803D] rounded-t-xl transition-all duration-500"
                      style={{ height: `${Math.max(12, heightPct)}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-[#5B6474] dark:text-slate-400">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex flex-col sm:flex-row gap-2.5 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            Unduh Laporan Agregat (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Cetak / PDF
          </button>
        </div>
      </div>
    </MosqueShell>
  );
}
