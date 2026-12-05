'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { FinanceReconciliation } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { CheckCircle2, ChevronRight, RefreshCw } from 'lucide-react';
import React, { useState } from 'react';

export default function FinanceReconciliationPage() {
  const { financeReconciliations, runFinanceReconciliation } = useApp();
  const [tab, setTab] = useState<FinanceReconciliation['sourceType']>('Bank/VA');
  const [detailOpen, setDetailOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [periodInput, setPeriodInput] = useState('Oktober 2026');

  const current =
    financeReconciliations.find((r) => r.sourceType === tab) || financeReconciliations[0];

  return (
    <FinanceShell title="Rekonsiliasi" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {(['Bank/VA', 'Payout', 'Program'] as FinanceReconciliation['sourceType'][]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Status Rekonsiliasi</p>
            <h2 className="text-lg font-extrabold text-[#102F60] dark:text-white">{current.period}</h2>
          </div>

          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <div className="inline-flex items-center gap-2 text-lg font-extrabold text-[#15803D] dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              {current.status}
            </div>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300 tabular-nums">
              Cocok {current.matchedCount} transaksi • Diperbarui {current.lastRunAt}
            </p>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
            <div className="py-3 flex justify-between gap-2">
              <span className="text-[#5B6474] dark:text-slate-300">Total Bank (Mutasi)</span>
              <span className="font-extrabold tabular-nums">{formatIdr(current.bankTotalIdr)}</span>
            </div>
            <div className="py-3 flex justify-between gap-2">
              <span className="text-[#5B6474] dark:text-slate-300">Total Sistem</span>
              <span className="font-extrabold tabular-nums">{formatIdr(current.systemTotalIdr)}</span>
            </div>
            <div className="py-3 flex justify-between gap-2">
              <span className="text-[#5B6474] dark:text-slate-300">Selisih</span>
              <span className="font-extrabold text-[#15803D] tabular-nums">{formatIdr(current.varianceIdr)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDetailOpen(true)}
            className="w-full min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between text-xs font-bold"
          >
            <span>Lihat Detail Rekonsiliasi</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </section>

        <button
          type="button"
          onClick={() => setRunOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Mulai Rekonsiliasi Baru
        </button>
      </div>

      <ModalCard
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={`Detail Rekonsiliasi ${current.sourceType}`}
        subtitle={current.period}
      >
        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
            <span>Mutasi BCA &amp; VA Mandiri Terverifikasi</span>
            <strong className="text-[#15803D] tabular-nums">{current.matchedCount} baris</strong>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
            <span>Transaksi Unmatched</span>
            <strong className="tabular-nums">0 transaksi</strong>
          </div>
        </div>
      </ModalCard>

      <ModalCard
        open={runOpen}
        onClose={() => setRunOpen(false)}
        title="Mulai Rekonsiliasi Baru"
        subtitle="Sistem akan mencocokkan mutasi bank/VA dengan entri ledger."
      >
        <div className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="font-bold">Periode Rekonsiliasi</label>
            <input
              value={periodInput}
              onChange={(e) => setPeriodInput(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              runFinanceReconciliation(tab, periodInput);
              setRunOpen(false);
            }}
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold"
          >
            Jalankan Pencocokan Otomatis
          </button>
        </div>
      </ModalCard>
    </FinanceShell>
  );
}
