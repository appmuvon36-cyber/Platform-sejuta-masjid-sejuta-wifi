'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { FinanceTransactionCategory } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function FinanceInflowsPage() {
  const { financeTransactions, recordFinanceTransaction } = useApp();
  const [tab, setTab] = useState<'ALL' | 'Sponsor' | 'CSR' | 'Lainnya'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [partyName, setPartyName] = useState('PT Amanah Sejahtera');
  const [category, setCategory] = useState<FinanceTransactionCategory>('Sponsor');
  const [description, setDescription] = useState('Sponsor Program WiFi Gelombang 3');
  const [amountIdr, setAmountIdr] = useState(150000000);
  const [method, setMethod] = useState('Transfer Bank');

  const inflows = financeTransactions.filter((t) => {
    if (t.kind !== 'PENERIMAAN') return false;
    if (tab === 'ALL') return true;
    return t.category === tab;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordFinanceTransaction({
      kind: 'PENERIMAAN',
      category,
      partyName,
      description,
      amountIdr,
      dateLabel: '14 Okt 2026',
      method,
      destinationAccount: 'BCA - 1234567890 (Sejuta Masjid Sejuta WiFi)',
      status: 'Selesai',
    });
    setModalOpen(false);
  };

  return (
    <FinanceShell title="Penerimaan Dana" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {(['ALL', 'Sponsor', 'CSR', 'Lainnya'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t === 'ALL' ? 'Semua' : t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            Catat Penerimaan
          </button>
        </div>

        <div className="space-y-3">
          {inflows.map((trx) => (
            <Link
              key={trx.id}
              href={`/finance/transactions/${trx.id}`}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                  {trx.partyName}
                </p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">{trx.description}</p>
                <p className="text-sm font-extrabold text-[#102F60] dark:text-emerald-400 tabular-nums pt-0.5">
                  {formatIdr(trx.amountIdr)}
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{trx.dateLabel}</p>
              </div>
              <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      <ModalCard
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Catat Penerimaan Dana Baru"
        subtitle="Entri dicatat ke ledger append-only."
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="font-bold">Sumber / Nama Mitra</label>
            <input
              required
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FinanceTransactionCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value="Sponsor">Sponsor</option>
                <option value="CSR">CSR</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold">Metode</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Virtual Account">Virtual Account</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="font-bold">Keterangan Program</label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold">Nominal (Rp)</label>
            <input
              type="number"
              min={100000}
              step={100000}
              value={amountIdr}
              onChange={(e) => setAmountIdr(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-bold tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Entri Penerimaan
          </button>
        </form>
      </ModalCard>
    </FinanceShell>
  );
}
