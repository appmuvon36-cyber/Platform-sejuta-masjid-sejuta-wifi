'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { GroupedBarChart } from '@/packages/ui/PortalCharts';
import { Calculator, ChevronRight, Download, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';

export default function FinanceReportsPage() {
  const { financeBudgets, showToast } = useApp();
  const [period, setPeriod] = useState('Okt 2026');
  const [tab, setTab] = useState<'RINGKASAN' | 'REALISASI' | 'PELAPORAN'>('RINGKASAN');
  const [marginOpen, setMarginOpen] = useState(false);

  const chartData = [
    { label: 'Jul', primary: 850, secondary: 420 },
    { label: 'Agt', primary: 1120, secondary: 580 },
    { label: 'Sep', primary: 1450, secondary: 620 },
    { label: 'Okt', primary: 2000, secondary: 754 },
  ];

  return (
    <FinanceShell title="Laporan Keuangan" showBack backHref="/finance/dashboard">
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
            <option value="Kuartal III 2026">Kuartal III 2026</option>
          </select>
        </div>

        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1 w-full sm:w-auto">
          {[
            { id: 'RINGKASAN', label: 'Ringkasan' },
            { id: 'REALISASI', label: 'Realisasi' },
            { id: 'PELAPORAN', label: 'Pelaporan' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'RINGKASAN' | 'REALISASI' | 'PELAPORAN')}
              className={`flex-1 sm:flex-initial px-3 py-2 rounded-lg text-xs font-bold ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'RINGKASAN' && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Arus Kas Program ({period}, Juta Rp)
            </h2>
            <GroupedBarChart
              data={chartData}
              primaryLabel="Penerimaan"
              secondaryLabel="Penyaluran"
              primaryColor="#1769C2"
              secondaryColor="#15803D"
              formatValue={(v) => `Rp ${v} Jt`}
            />
          </div>
        )}

        {tab === 'REALISASI' && (
          <div className="space-y-2.5">
            {financeBudgets.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2"
              >
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#102F60] dark:text-white">{b.programTitle}</span>
                  <span className="text-[#15803D]">{b.realizationPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                  <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${b.realizationPct}%` }} />
                </div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                  {formatIdr(b.realizedIdr)} dari {formatIdr(b.allocatedIdr)}
                </p>
              </div>
            ))}
          </div>
        )}

        {tab === 'PELAPORAN' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-xs space-y-2">
              <p className="font-bold text-[#102F60] dark:text-white">Status Pelaporan Kepatuhan</p>
              <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
                Seluruh laporan arus kas bulanan, bukti transfer payout mitra, dan pemisahan dana terikat CSR telah siap untuk audit internal dan eksternal.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMarginOpen(true)}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] p-4 flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                  <Calculator className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white">
                    Aturan Komisi &amp; Margin Kontribusi Kampanye
                  </p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300">
                    Tarif komisi per RT aktif vs benchmark subsidi WiFi masjid 12 bulan
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
            </button>
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
          <div className="py-2 flex justify-between">
            <span className="text-[#5B6474] dark:text-slate-400">Total Penerimaan</span>
            <strong className="text-[#102F60] dark:text-white tabular-nums">Rp 2.000.000.000</strong>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-[#5B6474] dark:text-slate-400">Total Penyaluran</span>
            <strong className="text-[#102F60] dark:text-white tabular-nums">Rp 754.200.000</strong>
          </div>
          <div className="py-2 flex justify-between">
            <span className="font-bold text-[#102F60] dark:text-white">Saldo Akhir</span>
            <strong className="text-[#15803D] tabular-nums">Rp 1.245.800.000</strong>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            showToast(`Laporan Keuangan ${period} (PDF) disiapkan untuk diunduh.`);
            if (typeof window !== 'undefined') window.print();
          }}
          className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Unduh Laporan (PDF)
        </button>
      </div>

      <ModalCard
        open={marginOpen}
        onClose={() => setMarginOpen(false)}
        title="Aturan Komisi & Margin Kontribusi (FIN-001 & FIN-009)"
        subtitle="Model ekonomi kampanye 25 rumah tangga per masjid"
        footer={
          <button
            type="button"
            onClick={() => setMarginOpen(false)}
            className="min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold"
          >
            Tutup
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3.5 space-y-2">
            <div className="flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Komisi ISP Tier Fiber FTTH</span>
              <strong className="tabular-nums">Rp 320.000 / RT aktif</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Komisi ISP Tier Wireless FWA</span>
              <strong className="tabular-nums">Rp 250.000 / RT aktif</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Pendapatan Komisi (25 RT FTTH)</span>
              <strong className="text-[#1769C2] tabular-nums">Rp 8.000.000 / masjid</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Benchmark Subsidi WiFi Masjid 12 Bln</span>
              <strong className="text-[#B45309] tabular-nums">Rp 5.400.000 / masjid</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
              <span className="font-bold text-[#102F60] dark:text-white">Margin Kontribusi Bersih</span>
              <strong className="text-[#15803D] tabular-nums">+Rp 2.600.000 / kampanye (32,5%)</strong>
            </div>
          </div>

          <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              Dana terikat CSR dicatat terpisah pada sub-ledger khusus sehingga tidak bercampur dengan biaya operasional reguler.
            </p>
          </div>
        </div>
      </ModalCard>
    </FinanceShell>
  );
}
