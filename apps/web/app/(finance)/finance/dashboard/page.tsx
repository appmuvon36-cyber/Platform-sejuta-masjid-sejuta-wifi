'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat, cardClass } from '@/components/portal/Controls';
import { formatRupiah, formatRupiahShort } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { getFinanceSummary } from '@sejuta/api-client';
import { GroupedBarChart } from '@sejuta/ui/PortalCharts';
import { ArrowLeftRight, BarChart3, ChevronRight, Eye, EyeOff, FileCheck2, FileSpreadsheet, RefreshCw, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' });

export default function FinanceDashboardPage() {
  const summary = useResource((signal) => getFinanceSummary(signal), []);
  const [masked, setMasked] = useState(false);
  const money = (v: string | undefined) => (masked ? 'Rp•••••••' : formatRupiah(v, summary.data?.currency));
  const s = summary.data;

  return (
    <FinanceShell title="Finance Dashboard" showBack backHref="/">
      {summary.error ? (
        <ApiErrorPanel error={summary.error} onRetry={summary.reload} />
      ) : !s ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMasked((m) => !m)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold inline-flex items-center gap-1.5"
            >
              {masked ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              {masked ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat label="Total Penerimaan" value={money(s.inflow_total)} tone="green" />
            <Stat label="Total Penyaluran" value={money(s.outflow_total)} />
            <Stat label="Saldo Bersih" value={money(s.net_total)} tone={Number(s.net_total) < 0 ? 'red' : 'green'} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Penerimaan Bulan Ini" value={money(s.inflow_month)} tone="green" />
            <Stat label="Penyaluran Bulan Ini" value={money(s.outflow_month)} />
          </div>

          <section className={`${cardClass} space-y-3`}>
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Arus Kas Bulanan</h2>
            {s.monthly.length === 0 ? (
              <p className="text-xs text-[#5B6474] dark:text-slate-300">Belum ada transaksi tercatat.</p>
            ) : (
              <GroupedBarChart
                data={s.monthly.map((m) => ({ label: monthLabel.format(new Date(m.month)), primary: Number(m.inflow), secondary: Number(m.outflow) }))}
                primaryLabel="Penerimaan"
                secondaryLabel="Penyaluran"
                primaryColor="#15803D"
                secondaryColor="#1769C2"
                formatValue={(v) => (masked ? '•••' : formatRupiahShort(v))}
              />
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Perlu Ditindaklanjuti</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { href: '/finance/reconciliation', label: 'Transaksi belum direkonsiliasi', count: s.unreconciled_count, icon: RefreshCw },
                { href: '/finance/audit', label: 'Koreksi ledger menunggu persetujuan', count: s.pending_adjustments, icon: ShieldCheck },
                { href: '/finance/payouts', label: 'Settlement menunggu persetujuan', count: s.settlements_awaiting_approval, icon: FileCheck2 },
                {
                  href: '/finance/invoices',
                  label: `Invoice belum dibayar (${masked ? '•••' : formatRupiah(s.outstanding_invoice_amount, s.currency)})`,
                  count: s.outstanding_invoices,
                  icon: FileSpreadsheet,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} className={`${cardClass} flex items-center justify-between gap-3 hover:border-[#15803D]`}>
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-bold text-[#102F60] dark:text-white">{item.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <strong className={`tabular-nums ${item.count > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}>{item.count}</strong>
                      <ChevronRight className="w-4 h-4 text-[#5B6474]" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { href: '/finance/inflows', label: 'Penerimaan', icon: ArrowLeftRight },
              { href: '/finance/outflows', label: 'Penyaluran', icon: ArrowLeftRight },
              { href: '/finance/reports', label: 'Laporan', icon: BarChart3 },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <Link key={m.href} href={m.href} className={`${cardClass} flex items-center gap-2.5 hover:border-[#15803D]`}>
                  <Icon className="w-4 h-4 text-[#1769C2]" />
                  <span className="text-xs font-bold text-[#102F60] dark:text-white">{m.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </FinanceShell>
  );
}
