'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { FinanceInvoice } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { CheckCircle2, FileSpreadsheet, Plus } from 'lucide-react';
import React, { useState } from 'react';

export default function FinanceInvoicesPage() {
  const { financeInvoices, uploadFinanceInvoice, approveFinanceInvoice, showToast } = useApp();
  const [direction, setDirection] = useState<'MASUK' | 'KELUAR'>('MASUK');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selected, setSelected] = useState<FinanceInvoice | null>(null);

  const [invoiceNumber, setInvoiceNumber] = useState('INV-2026-00129');
  const [partnerName, setPartnerName] = useState('PT Nusantara Internet');
  const [amountIdr, setAmountIdr] = useState('120000000');
  const [dueDate, setDueDate] = useState('25 Okt 2026');

  const filtered = financeInvoices.filter((inv) => inv.direction === direction);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceNumber.trim() || !partnerName.trim()) {
      showToast('Lengkapi nomor invoice dan nama mitra.');
      return;
    }
    uploadFinanceInvoice({
      invoiceNumber: invoiceNumber.trim(),
      direction,
      partnerName: partnerName.trim(),
      amountIdr: Number(amountIdr) || 0,
      dueDate: dueDate.trim() || '30 Okt 2026',
      status: 'Menunggu',
    });
    setUploadOpen(false);
  };

  return (
    <FinanceShell title="Invoice & Tagihan" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          <button
            type="button"
            onClick={() => setDirection('MASUK')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              direction === 'MASUK' ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Invoice Masuk
          </button>
          <button
            type="button"
            onClick={() => setDirection('KELUAR')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              direction === 'KELUAR' ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Invoice Keluar
          </button>
        </div>

        <div className="space-y-2.5">
          {filtered.map((inv) => (
            <button
              key={inv.id}
              type="button"
              onClick={() => setSelected(inv)}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 text-left hover:border-[#15803D]"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{inv.invoiceNumber}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{inv.partnerName}</p>
                  <p className="text-xs font-extrabold text-[#102F60] dark:text-white mt-1 tabular-nums">
                    {formatIdr(inv.amountIdr)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#B91C1C] dark:text-red-400">
                    Jatuh Tempo: {inv.dueDate}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold shrink-0 ${
                  inv.status === 'Lunas'
                    ? 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {inv.status}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Upload Invoice
        </button>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.invoiceNumber || 'Detail Invoice'}
        subtitle={selected?.partnerName}
        footer={
          selected && selected.status !== 'Lunas' ? (
            <button
              type="button"
              onClick={() => {
                approveFinanceInvoice(selected.id);
                setSelected(null);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Setujui &amp; Tandai Lunas
            </button>
          ) : null
        }
      >
        {selected && (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Nominal Tagihan</span>
              <strong className="tabular-nums">{formatIdr(selected.amountIdr)}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Jatuh Tempo</span>
              <strong>{selected.dueDate}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Status</span>
              <strong className={selected.status === 'Lunas' ? 'text-[#15803D]' : 'text-[#B45309]'}>
                {selected.status}
              </strong>
            </div>
          </div>
        )}
      </ModalCard>

      <ModalCard
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Invoice Baru"
        subtitle={`Kategori: Invoice ${direction === 'MASUK' ? 'Masuk' : 'Keluar'}`}
      >
        <form onSubmit={handleUpload} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nomor Invoice</label>
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Nama Mitra</label>
            <input
              type="text"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Nominal (Rp)</label>
              <input
                type="number"
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                required
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Jatuh Tempo</label>
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan &amp; Unggah Invoice
          </button>
        </form>
      </ModalCard>
    </FinanceShell>
  );
}
