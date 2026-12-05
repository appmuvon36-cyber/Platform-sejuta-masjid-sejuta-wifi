'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { JournalCard } from '@/components/finance/JournalCard';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, cardClass, dangerButton, inputClass, textareaClass } from '@/components/portal/Controls';
import { formatDate, formatDateTime, formatRupiah, todayIso } from '@/lib/api/labels';
import { CATEGORY_LABELS, COUNTERPARTY_LABELS, METHOD_LABELS, TRANSACTION_STATUS } from '@/lib/api/financeLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { getTransaction, newIdempotencyKey, requestLedgerAdjustment } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

export default function FinanceTransactionDetailPage() {
  const params = useParams<{ id: string }>();
  const { me } = useAuth();
  const canRequest = (me?.capabilities ?? []).includes('finance.ledger_adjustment.request');
  const detail = useResource((signal) => getTransaction(params.id, signal), [params.id]);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [postingDate, setPostingDate] = useState(todayIso());
  const [key] = useState(newIdempotencyKey);
  const action = useAction();

  const t = detail.data?.transaction;
  return (
    <FinanceShell title="Detail Transaksi" showBack backHref={t?.direction === 'outflow' ? '/finance/outflows' : '/finance/inflows'}>
      {detail.error ? (
        <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
      ) : !detail.data || !t ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-4 text-xs">
          <section className={`${cardClass} space-y-3`}>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{t.reference_number}</span>
              <Badge tone={TRANSACTION_STATUS[t.status].tone}>{TRANSACTION_STATUS[t.status].label}</Badge>
              <Badge tone={t.direction === 'inflow' ? 'green' : 'blue'}>{t.direction === 'inflow' ? 'Penerimaan' : 'Penyaluran'}</Badge>
            </div>
            <p className={`text-2xl font-extrabold tabular-nums ${t.direction === 'inflow' ? 'text-[#15803D]' : 'text-[#102F60] dark:text-white'}`}>
              {formatRupiah(t.amount, t.currency)}
            </p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
              {[
                ['Pihak', `${t.counterparty_name} (${COUNTERPARTY_LABELS[t.counterparty_type]})`],
                ['Kategori', CATEGORY_LABELS[t.category]],
                ['Tanggal transaksi', formatDate(t.occurred_on)],
                ['Metode', METHOD_LABELS[t.payment_method]],
                ['Akun debit', t.debit_account_name],
                ['Akun kredit', t.credit_account_name],
                ['Referensi bank / VA', t.external_reference ?? '-'],
                ['Perjanjian sponsor', t.agreement_number ?? '-'],
                ['Dicatat oleh', `${t.recorded_by_name ?? '-'} • ${formatDateTime(t.created_at)}`],
                ['Rekonsiliasi', t.reconciled_at ? `${t.reconciliation_reference ?? ''} • ${formatDateTime(t.reconciled_at)}` : 'Belum'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] text-[#5B6474] dark:text-slate-400">{label}</dt>
                  <dd className="font-semibold text-[#102F60] dark:text-white break-words">{value}</dd>
                </div>
              ))}
            </dl>
            <p>{t.description}</p>
            {t.reconciliation_note && <p className="italic">Catatan rekonsiliasi: {t.reconciliation_note}</p>}
            {t.reversed_at && <p className="text-[#B45309]">Transaksi dibalik pada {formatDateTime(t.reversed_at)}.</p>}
            {canRequest && t.status !== 'reversed' && (
              <button type="button" onClick={() => setReverseOpen(true)} className={dangerButton}>
                Ajukan Pembalikan
              </button>
            )}
          </section>
          <section className="space-y-2">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Jurnal Ledger</h2>
            {detail.data.journal ? <JournalCard journal={detail.data.journal} /> : <p className="text-[#5B6474]">Jurnal belum tersedia.</p>}
          </section>
        </div>
      )}
      <ModalCard open={reverseOpen} onClose={() => setReverseOpen(false)} title="Ajukan Pembalikan Transaksi" subtitle="Ledger bersifat append-only: pembalikan memposting jurnal lawan setelah disetujui petugas lain.">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(
              () =>
                requestLedgerAdjustment(
                  { adjustment_type: 'reversal', transaction_id: params.id, posting_date: postingDate, reason: reason.trim(), evidence_reference: evidence.trim(), currency: t?.currency ?? 'IDR', lines: [] },
                  key,
                ),
              'Permintaan pembalikan diajukan dan menunggu persetujuan.',
              () => setReverseOpen(false),
            );
          }}
        >
          <Field label="Tanggal posting" htmlFor="rev-date">
            <input id="rev-date" type="date" required value={postingDate} onChange={(e) => setPostingDate(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Alasan (min. 10 karakter)" htmlFor="rev-reason">
            <textarea id="rev-reason" rows={3} required minLength={10} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Referensi bukti" htmlFor="rev-evidence" hint="Nomor memo, surat, atau mutasi bank yang mendasari.">
            <input id="rev-evidence" required minLength={3} maxLength={200} value={evidence} onChange={(e) => setEvidence(e.target.value)} className={inputClass} />
          </Field>
          <FormError message={action.error} />
          <button type="submit" disabled={action.busy} className={`${dangerButton} w-full`}>Ajukan</button>
        </form>
      </ModalCard>
    </FinanceShell>
  );
}
