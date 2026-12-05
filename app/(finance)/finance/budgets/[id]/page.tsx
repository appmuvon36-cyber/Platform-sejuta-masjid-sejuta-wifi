'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { BarChart3, ChevronRight, CreditCard, FileText } from 'lucide-react';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

export default function FinanceBudgetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { financeBudgets, financeTransactions } = useApp();
  const budget = financeBudgets.find((b) => b.id === id) || financeBudgets[0];
  const [modalKey, setModalKey] = useState<'REALISASI' | 'PEMBAYARAN' | 'DOKUMEN' | null>(null);

  const relatedTrx = financeTransactions.filter((t) => t.programId === budget.id);

  return (
    <FinanceShell title="Detail Program" showBack backHref="/finance/budgets">
      <div className="space-y-4">
        <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xs">
          <img
            src={budget.imageUrl}
            alt={budget.programTitle}
            referrerPolicy="no-referrer"
            className="w-full h-44 sm:h-52 object-cover"
          />
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#102F60] dark:text-white">
                {budget.programTitle}
              </h2>
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold">
                {budget.status}
              </span>
            </div>

            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Periode</span>
                <span className="font-bold">{budget.period}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Anggaran</span>
                <span className="font-bold tabular-nums">{formatIdr(budget.allocatedIdr)}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Realisasi</span>
                <span className="font-bold text-[#15803D] tabular-nums">
                  {formatIdr(budget.realizedIdr)} ({budget.realizationPct}%)
                </span>
              </div>
            </div>

            <div className="h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
              <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${budget.realizationPct}%` }} />
            </div>

            <div className="space-y-2 pt-1">
              {[
                { key: 'REALISASI' as const, label: 'Rincian Realisasi', icon: BarChart3 },
                { key: 'PEMBAYARAN' as const, label: 'Daftar Pembayaran', icon: CreditCard },
                { key: 'DOKUMEN' as const, label: 'Dokumen Program', icon: FileText },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => setModalKey(row.key)}
                    className="w-full min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-3 hover:border-[#15803D] text-xs font-bold"
                  >
                    <span className="inline-flex items-center gap-2.5 text-[#102F60] dark:text-white">
                      <Icon className="w-4 h-4 text-[#15803D]" />
                      {row.label}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#5B6474]" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <ModalCard
        open={modalKey !== null}
        onClose={() => setModalKey(null)}
        title={
          modalKey === 'REALISASI'
            ? 'Rincian Realisasi Anggaran'
            : modalKey === 'PEMBAYARAN'
            ? 'Daftar Pembayaran Program'
            : 'Dokumen & SK Anggaran Program'
        }
        subtitle={budget.programTitle}
      >
        {modalKey === 'REALISASI' && (
          <div className="space-y-2.5 text-xs">
            {budget.lineItems.map((li) => (
              <div key={li.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
                <p className="font-bold">{li.label}</p>
                <div className="flex justify-between text-[#5B6474] dark:text-slate-300 tabular-nums">
                  <span>Alokasi: {formatIdr(li.plannedIdr)}</span>
                  <strong className="text-[#15803D]">Realisasi: {formatIdr(li.spentIdr)}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
        {modalKey === 'PEMBAYARAN' && (
          <div className="space-y-2 text-xs">
            {relatedTrx.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between gap-2">
                <div>
                  <p className="font-bold">{t.partyName}</p>
                  <p className="text-[#5B6474] dark:text-slate-400">{t.referenceCode}</p>
                </div>
                <strong className="tabular-nums">{formatIdr(t.amountIdr)}</strong>
              </div>
            ))}
          </div>
        )}
        {modalKey === 'DOKUMEN' && (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
              <p className="font-bold">RAB_{budget.id}.pdf</p>
              <p className="text-[#5B6474] dark:text-slate-400">Disetujui oleh Tim Finance &amp; Super Admin</p>
            </div>
          </div>
        )}
      </ModalCard>
    </FinanceShell>
  );
}
