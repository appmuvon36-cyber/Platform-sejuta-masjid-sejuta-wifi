'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import type { IspSettlement } from '@/packages/schemas';
import { Printer, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

const MONTHLY_TREND = [
  { month: 'Jul', count: 2 },
  { month: 'Agt', count: 3 },
  { month: 'Sep', count: 4 },
  { month: 'Okt', count: 5 },
];

export default function IspReportsPage() {
  const { ispJobs, ispSession, ispSettlements, showToast } = useApp();
  const [period, setPeriod] = useState('Oktober 2026');
  const [selectedSettlement, setSelectedSettlement] = useState<IspSettlement | null>(null);

  const myJobs = ispJobs.filter((j) => j.ispId === ispSession.ispId);
  const totalJobs = Math.max(12, myJobs.length + 9);
  const activeCount = Math.max(7, myJobs.filter((j) => j.status === 'SELESAI').length + 6);
  const inProgressCount = Math.max(5, myJobs.filter((j) => j.status !== 'SELESAI').length + 3);
  const completionRate = Math.round((activeCount / totalJobs) * 100);

  const handlePrintPdf = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
    showToast(`Laporan Kinerja & SLA periode ${period} siap dicetak sebagai PDF.`);
  };

  return (
    <IspShell title="Laporan & Kinerja" showBack backHref="/partner/dashboard">
      <div className="space-y-5">
        {/* Periode Selector (Screen 14) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Periode Laporan</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-bold text-[#102F60] dark:text-white"
          >
            <option value="Oktober 2026">Oktober 2026</option>
            <option value="September 2026">September 2026</option>
            <option value="Agustus 2026">Agustus 2026</option>
          </select>
        </section>

        {/* 4 KPI Cards (Screen 14) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <p className="text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {totalJobs}
            </p>
            <p className="text-xs font-semibold">Total Penugasan</p>
          </div>
          <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-[#56B8E8] tabular-nums">
              {activeCount}
            </p>
            <p className="text-xs font-semibold">Layanan Aktif</p>
          </div>
          <div className="rounded-2xl bg-[#FEF3C7] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 text-center space-y-1">
            <p className="text-2xl font-extrabold text-[#B45309] dark:text-amber-300 tabular-nums">
              {inProgressCount}
            </p>
            <p className="text-xs font-semibold">Dalam Proses</p>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <p className="text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {completionRate}%
            </p>
            <p className="text-xs font-semibold">Tingkat Selesai</p>
          </div>
        </section>

        {/* Tren Instalasi Bar Chart (Screen 14) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white">Tren Instalasi</h2>
          <div className="grid grid-cols-4 gap-4 items-end h-40 pt-4 border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-2">
            {MONTHLY_TREND.map((item) => {
              const heightPct = Math.round((item.count / 6) * 100);
              return (
                <div key={item.month} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-[#102F60] dark:text-white tabular-nums">
                    {item.count}
                  </span>
                  <div
                    className="w-10 sm:w-12 rounded-t-xl bg-gradient-to-t from-[#15803D] to-[#10B981] transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Keuangan & Komisi Read-Only Statement (PRD §14.2) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white">
              Rincian Settlement &amp; Komisi (Read-Only)
            </h2>
            <span className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Berlaku setelah aktivasi terverifikasi
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-400">
                  <th className="py-2 pr-3">Masjid / Lokasi</th>
                  <th className="py-2 pr-3">Periode</th>
                  <th className="py-2 pr-3 tabular-nums">Pelanggan Aktif</th>
                  <th className="py-2 pr-3 tabular-nums">Komisi</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                {ispSettlements.map((st) => (
                  <tr
                    key={st.id}
                    onClick={() => setSelectedSettlement(st)}
                    className="cursor-pointer hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] transition"
                  >
                    <td className="py-2.5 pr-3 font-bold text-[#102F60] dark:text-white">{st.mosqueName}</td>
                    <td className="py-2.5 pr-3">{st.period}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{st.activatedHouseholds} RT</td>
                    <td className="py-2.5 pr-3 font-bold tabular-nums">
                      Rp {st.commissionIdr.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          st.status === 'SETTLED'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : st.status === 'ELIGIBLE'
                            ? 'bg-sky-100 text-[#102F60]'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {st.status === 'SETTLED'
                          ? 'Dibayarkan'
                          : st.status === 'ELIGIBLE'
                          ? 'Siap Settlement'
                          : 'Menunggu Aktivasi'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <button
          type="button"
          onClick={handlePrintPdf}
          className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Printer className="w-4 h-4" />
          Unduh Laporan (PDF)
        </button>
      </div>

      {/* Modal Detail Settlement & Komisi (Read-Only) */}
      {selectedSettlement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-[#102F60] dark:text-white">
                  Detail Settlement &amp; Komisi
                </h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">
                  {selectedSettlement.mosqueName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSettlement(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Periode Penagihan</span>
                <span className="font-bold text-[#102F60] dark:text-white">{selectedSettlement.period}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Pelanggan Rumah Tangga Aktif</span>
                <span className="font-bold tabular-nums">{selectedSettlement.activatedHouseholds} Rumah Tangga</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Nilai Komisi / Settlement</span>
                <span className="font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  Rp {selectedSettlement.commissionIdr.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Status Pencairan</span>
                <span className="font-bold">
                  {selectedSettlement.status === 'SETTLED'
                    ? 'Dibayarkan'
                    : selectedSettlement.status === 'ELIGIBLE'
                    ? 'Siap Settlement'
                    : 'Menunggu Aktivasi'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Pernyataan settlement bersifat read-only dan dihitung otomatis setelah layanan WiFi masjid dan pelanggan rumah tangga terverifikasi aktif.
            </p>

            <button
              type="button"
              onClick={() => setSelectedSettlement(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold"
            >
              Tutup Rincian
            </button>
          </div>
        </div>
      )}
    </IspShell>
  );
}
