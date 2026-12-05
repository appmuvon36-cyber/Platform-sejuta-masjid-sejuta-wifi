'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import {
  ArrowLeftRight,
  BarChart3,
  Eye,
  EyeOff,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function FinanceDashboardPage() {
  const { financeTransactions, financePayouts } = useApp();
  const [period, setPeriod] = useState('Oktober 2026');
  const [masked, setMasked] = useState(false);

  const extraInflows = financeTransactions
    .filter((t) => t.kind === 'PENERIMAAN' && t.status !== 'Reversal')
    .reduce((a, b) => a + b.amountIdr, 0);
  const extraOutflows = financeTransactions
    .filter((t) => t.kind === 'PENYALURAN' && t.status !== 'Reversal')
    .reduce((a, b) => a + b.amountIdr, 0);

  const totalPenerimaan = 1250000000 + extraInflows;
  const totalPenyaluran = 279200000 + extraOutflows;
  const saldoOperasional = Math.max(0, totalPenerimaan - totalPenyaluran);

  return (
    <FinanceShell title="Finance Dashboard" showBack backHref="/">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Periode</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold"
          >
            <option value="Oktober 2026">Oktober 2026</option>
            <option value="September 2026">September 2026</option>
            <option value="Kuartal III 2026">Kuartal III 2026</option>
          </select>
        </div>

        {/* Emerald Balance Card (Screen 03) */}
        <section className="rounded-3xl bg-gradient-to-r from-[#15803D] to-[#10B981] text-white p-5 sm:p-6 shadow-lg flex items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-emerald-100">Saldo Operasional</p>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums">
              {masked ? 'Rp ••••••••••' : formatIdr(saldoOperasional)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMasked((m) => !m)}
            aria-label="Sembunyikan atau tampilkan saldo"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
          >
            {masked ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
          </button>
        </section>

        {/* Penerimaan & Penyaluran Summary */}
        <section className="grid grid-cols-2 gap-3">
          <Link
            href="/finance/inflows"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1 hover:border-[#15803D]"
          >
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Penerimaan</p>
            <p className="text-base sm:text-xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {masked ? 'Rp •••••••' : formatIdr(totalPenerimaan)}
            </p>
          </Link>
          <Link
            href="/finance/outflows"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1 hover:border-[#15803D]"
          >
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Penyaluran</p>
            <p className="text-base sm:text-xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {masked ? 'Rp •••••••' : formatIdr(totalPenyaluran)}
            </p>
          </Link>
        </section>

        {/* Realisasi Anggaran */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Realisasi Anggaran</span>
            <span className="text-[#15803D] dark:text-emerald-400 tabular-nums">62%</span>
          </div>
          <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
            <div className="h-full rounded-full bg-[#15803D]" style={{ width: '62%' }} />
          </div>
        </section>

        {/* 4 Quick Tiles (Screen 03) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/finance/inflows', label: 'Transaksi', sub: `${financeTransactions.length} entri ledger`, icon: ArrowLeftRight },
            { href: '/finance/reconciliation', label: 'Rekonsiliasi', sub: 'Cocok 124 transaksi', icon: RefreshCw },
            {
              href: '/finance/payouts',
              label: 'Payout',
              sub: `${financePayouts.filter((p) => p.status === 'Menunggu').length} menunggu approval`,
              icon: FileCheck2,
            },
            { href: '/finance/reports', label: 'Laporan', sub: 'Arus kas & PDF', icon: BarChart3 },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center text-center gap-2 hover:border-[#15803D] transition shadow-xs"
              >
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">{tile.label}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{tile.sub}</p>
                </div>
              </Link>
            );
          })}
        </section>

        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Kepatuhan Ledger &amp; Dual-Approval:</strong> Seluruh transaksi bersifat append-only (koreksi dicatat melalui jurnal reversal) dan pencairan payout mitra wajib disetujui oleh pejabat berbeda setelah bukti aktivasi terverifikasi.
          </p>
        </section>
      </div>
    </FinanceShell>
  );
}
