'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ArrowLeftRight, ArrowUpRight, BarChart3, Eye, EyeOff, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function AdminFinancePage() {
  const { financeReconciliations, financePayouts } = useApp();
  const [tab, setTab] = useState<'RINGKASAN' | 'REKONSILIASI' | 'PAYOUT'>('RINGKASAN');
  const [masked, setMasked] = useState(false);

  return (
    <AdminShell title="Keuangan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'RINGKASAN', label: 'Ringkasan' },
              { id: 'REKONSILIASI', label: 'Rekonsiliasi' },
              { id: 'PAYOUT', label: 'Payout' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'RINGKASAN' | 'REKONSILIASI' | 'PAYOUT')}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link
            href="/finance/dashboard"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            Buka Portal Finance
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#15803D] to-[#16A34A] text-white p-5 space-y-2 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-100">Saldo Operasional</span>
            <button
              type="button"
              onClick={() => setMasked((m) => !m)}
              aria-label="Sembunyikan atau tampilkan saldo"
              className="p-1.5 rounded-lg hover:bg-white/15"
            >
              {masked ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold tabular-nums">
            {masked ? 'Rp ••••••••••••' : 'Rp 1.245.800.000'}
          </p>
        </div>

        {tab === 'RINGKASAN' && (
          <>
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5B6474] dark:text-slate-300">Penerimaan</span>
                <strong className="text-[#102F60] dark:text-white tabular-nums">
                  {masked ? 'Rp ••••••••' : 'Rp 2.000.000.000'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B6474] dark:text-slate-300">Penyaluran</span>
                <strong className="text-[#102F60] dark:text-white tabular-nums">
                  {masked ? 'Rp ••••••••' : 'Rp 754.200.000'}
                </strong>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-1.5">
                <div className="flex justify-between font-bold">
                  <span>Realisasi Anggaran</span>
                  <span className="text-[#15803D]">62%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                  <div className="h-full rounded-full bg-[#15803D] w-[62%]" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { href: '/finance/inflows', label: 'Transaksi', icon: ArrowLeftRight },
                { href: '/finance/reconciliation', label: 'Rekonsiliasi', icon: RefreshCw },
                { href: '/finance/reports', label: 'Laporan', icon: BarChart3 },
              ].map((q) => {
                const Icon = q.icon;
                return (
                  <Link
                    key={q.href}
                    href={q.href}
                    className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex flex-col items-center gap-1.5 text-center hover:border-[#15803D]"
                  >
                    <Icon className="w-5 h-5 text-[#15803D]" />
                    <span className="text-xs font-bold text-[#102F60] dark:text-white">{q.label}</span>
                  </Link>
                );
              })}
            </div>
          </>
        )}

        {tab === 'REKONSILIASI' && (
          <div className="space-y-2.5">
            {financeReconciliations.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#102F60] dark:text-white">
                    {r.sourceType} • {r.period}
                  </p>
                  <p className="text-[#5B6474] dark:text-slate-300">
                    Cocok {r.matchedCount} transaksi • Selisih {formatIdr(r.varianceIdr)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-[#15803D] font-bold">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'PAYOUT' && (
          <div className="space-y-2.5">
            {financePayouts.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#102F60] dark:text-white">{p.partnerName}</p>
                  <p className="text-[#5B6474] dark:text-slate-300 tabular-nums">
                    {formatIdr(p.amountIdr)} • {p.description}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-amber-50 text-[#B45309] font-bold">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
