'use client';

import { ApiErrorPanel } from '@/components/portal/ApiStates';
import { Field, FormError, inputClass, successButton } from '@/components/portal/Controls';
import { formatRupiah, parseRupiahInput, todayIso } from '@/lib/api/labels';
import { CATEGORY_LABELS, COUNTERPARTY_LABELS, INFLOW_CATEGORIES, METHOD_LABELS, OUTFLOW_CATEGORIES } from '@/lib/api/financeLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { adminListAgreements, listLedgerAccounts, newIdempotencyKey, recordTransaction, type TransactionCreate } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import React, { useState } from 'react';

/** Record an inflow or outflow; the API posts its balanced journal in the same transaction. */
export function TransactionForm({ direction, onClose, onSaved }: { direction: 'inflow' | 'outflow'; onClose: () => void; onSaved: (id: string) => void }) {
  const accounts = useResource((signal) => listLedgerAccounts(signal), []);
  const categories = direction === 'inflow' ? INFLOW_CATEGORIES : OUTFLOW_CATEGORIES;
  const [form, setForm] = useState<TransactionCreate>({
    direction,
    category: categories[0],
    counterparty_type: direction === 'inflow' ? 'sponsor' : 'isp',
    counterparty_name: '',
    sponsorship_id: null,
    amount: '',
    currency: 'IDR',
    occurred_on: todayIso(),
    payment_method: 'bank_transfer',
    external_reference: null,
    description: '',
    debit_account_id: '',
    credit_account_id: '',
  });
  const isSponsorship = form.category === 'sponsorship_payment';
  const agreements = useResource((signal) => adminListAgreements({ status: 'active' }, signal), [], isSponsorship);
  const [key] = useState(newIdempotencyKey);
  const action = useAction();
  const set = <K extends keyof TransactionCreate>(k: K, v: TransactionCreate[K]) => setForm((f) => ({ ...f, [k]: v }));
  const active = (accounts.data ?? []).filter((a) => a.status === 'active');

  return (
    <ModalCard open onClose={onClose} title={direction === 'inflow' ? 'Catat Penerimaan Dana' : 'Catat Penyaluran Dana'} subtitle="Transaksi diposting ke ledger append-only dan tidak dapat dihapus." maxWidthClass="max-w-2xl">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          let savedId = '';
          void action.run(
            async () => {
              const detail = await recordTransaction(
                {
                  ...form,
                  amount: parseRupiahInput(String(form.amount)),
                  sponsorship_id: isSponsorship ? form.sponsorship_id : null,
                  external_reference: form.external_reference?.trim() || null,
                  counterparty_name: form.counterparty_name.trim(),
                  description: form.description.trim(),
                },
                key,
              );
              savedId = detail.transaction.id;
            },
            'Transaksi tercatat dan jurnal diposting.',
            () => onSaved(savedId),
          );
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Field label="Kategori" htmlFor="tx-category">
            <select id="tx-category" value={form.category} onChange={(e) => set('category', e.target.value as TransactionCreate['category'])} className={inputClass}>
              {categories.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </Field>
          <Field label="Jenis pihak" htmlFor="tx-party-type">
            <select id="tx-party-type" value={form.counterparty_type} onChange={(e) => set('counterparty_type', e.target.value as TransactionCreate['counterparty_type'])} className={inputClass}>
              {Object.entries(COUNTERPARTY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
        {isSponsorship && (
          <Field label="Perjanjian sponsorship" htmlFor="tx-agreement">
            <select
              id="tx-agreement"
              required
              value={form.sponsorship_id ?? ''}
              onChange={(e) => {
                const agreement = agreements.data?.find((a) => a.id === e.target.value);
                setForm((f) => ({ ...f, sponsorship_id: e.target.value || null, counterparty_name: agreement?.sponsor_name ?? f.counterparty_name }));
              }}
              className={inputClass}
            >
              <option value="">Pilih perjanjian aktif</option>
              {(agreements.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.agreement_number} • {a.sponsor_name} (sisa komitmen {formatRupiah(String(Number(a.committed_amount) - Number(a.funded_amount)), a.currency)})
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Nama pihak" htmlFor="tx-party">
          <input id="tx-party" required minLength={2} maxLength={200} value={form.counterparty_name} onChange={(e) => set('counterparty_name', e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Field label="Nominal (Rp)" htmlFor="tx-amount">
            <input id="tx-amount" required inputMode="decimal" value={String(form.amount)} onChange={(e) => set('amount', e.target.value)} className={`${inputClass} font-bold tabular-nums`} />
          </Field>
          <Field label="Tanggal transaksi" htmlFor="tx-date">
            <input id="tx-date" type="date" required max={todayIso()} value={form.occurred_on} onChange={(e) => set('occurred_on', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Metode" htmlFor="tx-method">
            <select id="tx-method" value={form.payment_method} onChange={(e) => set('payment_method', e.target.value as TransactionCreate['payment_method'])} className={inputClass}>
              {Object.entries(METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Field label="Akun debit" htmlFor="tx-debit" hint={direction === 'inflow' ? 'Biasanya rekening bank (aset).' : 'Biasanya akun beban atau liabilitas.'}>
            <select id="tx-debit" required value={form.debit_account_id} onChange={(e) => set('debit_account_id', e.target.value)} className={inputClass}>
              <option value="">Pilih akun</option>
              {active.map((a) => (
                <option key={a.id} value={a.id}>{a.code} • {a.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Akun kredit" htmlFor="tx-credit" hint={direction === 'inflow' ? 'Biasanya akun pendapatan atau dana titipan.' : 'Biasanya rekening bank (aset).'}>
            <select id="tx-credit" required value={form.credit_account_id} onChange={(e) => set('credit_account_id', e.target.value)} className={inputClass}>
              <option value="">Pilih akun</option>
              {active
                .filter((a) => a.id !== form.debit_account_id)
                .map((a) => (
                  <option key={a.id} value={a.id}>{a.code} • {a.name}</option>
                ))}
            </select>
          </Field>
        </div>
        <Field label="Referensi bank / VA (opsional)" htmlFor="tx-ref">
          <input id="tx-ref" minLength={3} maxLength={120} value={form.external_reference ?? ''} onChange={(e) => set('external_reference', e.target.value)} className={inputClass} />
        </Field>
        <Field label="Keterangan" htmlFor="tx-desc">
          <input id="tx-desc" required minLength={3} maxLength={300} value={form.description} onChange={(e) => set('description', e.target.value)} className={inputClass} />
        </Field>
        {accounts.error ? <ApiErrorPanel error={accounts.error} onRetry={accounts.reload} /> : null}
        {accounts.data && active.length < 2 && (
          <p className="text-xs text-[#B45309]">Buat minimal dua akun ledger aktif di halaman Laporan → Bagan Akun sebelum mencatat transaksi.</p>
        )}
        {agreements.error ? <ApiErrorPanel error={agreements.error} onRetry={agreements.reload} /> : null}
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${successButton} w-full min-h-[48px]`}>Simpan Transaksi</button>
      </form>
    </ModalCard>
  );
}
