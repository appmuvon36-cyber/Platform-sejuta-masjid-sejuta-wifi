'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Building2, CheckCircle2, Download, RotateCcw } from 'lucide-react';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

export default function FinanceTransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { financeTransactions, reverseFinanceTransaction, showToast } = useApp();
  const trx = financeTransactions.find((t) => t.id === id) || financeTransactions[0];

  const [revOpen, setRevOpen] = useState(false);
  const [reason, setReason] = useState('');

  const handlePrintPdf = () => {
    showToast(`Menyiapkan bukti transaksi ${trx.referenceCode} (PDF)...`);
    if (typeof window !== 'undefined') window.print();
  };

  const handleReverse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      showToast('Alasan jurnal koreksi/reversal wajib diisi.');
      return;
    }
    reverseFinanceTransaction(trx.id, reason.trim());
    setReason('');
    setRevOpen(false);
  };

  return (
    <FinanceShell
      title="Detail Transaksi"
      showBack
      backHref={trx.kind === 'PENERIMAAN' ? '/finance/inflows' : '/finance/outflows'}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div className="text-center space-y-2 pb-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                trx.kind === 'PENERIMAAN'
                  ? 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-sky-50 text-[#1769C2] dark:bg-sky-950/60 dark:text-sky-300'
              }`}
            >
              {trx.kind === 'PENERIMAAN' ? 'Penerimaan' : 'Penyaluran'}
            </span>
            <p className="text-3xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {formatIdr(trx.amountIdr)}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                {trx.partyName}
              </p>
              <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{trx.description}</p>
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
            <div className="py-3 flex justify-between gap-4">
              <span className="text-[#5B6474] dark:text-slate-400">Tanggal</span>
              <span className="font-bold text-right">{trx.timestamp}</span>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <span className="text-[#5B6474] dark:text-slate-400">Metode</span>
              <span className="font-bold text-right">{trx.method}</span>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <span className="text-[#5B6474] dark:text-slate-400">Rekening Tujuan</span>
              <span className="font-bold text-right">{trx.destinationAccount}</span>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <span className="text-[#5B6474] dark:text-slate-400">Referensi</span>
              <span className="font-bold font-mono text-right">{trx.referenceCode}</span>
            </div>
            <div className="py-3 flex justify-between gap-4 items-center">
              <span className="text-[#5B6474] dark:text-slate-400">Status</span>
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#15803D]">
                <CheckCircle2 className="w-4 h-4" />
                {trx.status}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrintPdf}
          className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Unduh Bukti (PDF)
        </button>

        {trx.status !== 'Reversal' && (
          <button
            type="button"
            onClick={() => setRevOpen(true)}
            className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-2 hover:border-[#B45309]"
          >
            <RotateCcw className="w-4 h-4 text-[#B45309]" />
            Catat Koreksi / Reversal (Append-Only Ledger)
          </button>
        )}
      </div>

      <ModalCard
        open={revOpen}
        onClose={() => setRevOpen(false)}
        title="Catat Jurnal Koreksi (Reversal)"
        subtitle={`Referensi asli ${trx.referenceCode} tidak akan dihapus`}
      >
        <form onSubmit={handleReverse} className="space-y-3 text-xs">
          <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Sesuai kebijakan audit keuangan, entri buku besar bersifat append-only. Sistem akan menambahkan jurnal penyeimbang baru bernomor <strong>REV-{trx.referenceCode}</strong>.
          </p>
          <div>
            <label className="block font-bold mb-1">Alasan Koreksi *</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Koreksi kode alokasi program CSR..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#B45309] text-white font-bold text-sm"
          >
            Simpan Jurnal Reversal
          </button>
        </form>
      </ModalCard>
    </FinanceShell>
  );
}
