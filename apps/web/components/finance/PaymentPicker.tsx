'use client';

import { Field, inputClass } from '@/components/portal/Controls';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { searchTransactions } from '@sejuta/api-client';
import React from 'react';

/** Pick a recorded transaction of the exact amount to settle an invoice or settlement. */
export function PaymentPicker({
  direction,
  category,
  amount,
  value,
  onChange,
}: {
  direction: 'inflow' | 'outflow';
  category?: string;
  amount: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const list = useResource((signal) => searchTransactions({ direction, category }, null, signal), [direction, category]);
  const matches = (list.data?.items ?? []).filter((t) => t.status !== 'reversed' && Number(t.amount) === Number(amount));
  return (
    <Field
      label="Transaksi pembayaran"
      htmlFor="payment-tx"
      hint={list.data && matches.length === 0 ? `Belum ada transaksi ${direction === 'inflow' ? 'penerimaan' : 'penyaluran'} senilai ${formatRupiah(amount)}. Catat transaksinya terlebih dahulu.` : undefined}
    >
      <select id="payment-tx" required value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="">{list.loading ? 'Memuat transaksi...' : 'Pilih transaksi'}</option>
        {matches.map((t) => (
          <option key={t.id} value={t.id}>
            {t.reference_number} • {t.counterparty_name} • {formatDate(t.occurred_on)}
          </option>
        ))}
      </select>
    </Field>
  );
}
