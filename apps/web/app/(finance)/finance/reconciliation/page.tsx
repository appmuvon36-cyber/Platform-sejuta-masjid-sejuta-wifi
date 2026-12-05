'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { TransactionList } from '@/components/finance/TransactionList';
import { Field, FormError, inputClass, successButton, textareaClass } from '@/components/portal/Controls';
import { formatRupiah } from '@/lib/api/labels';
import { useAction } from '@/lib/api/useAction';
import { useAuth } from '@/lib/auth/AuthContext';
import { reconcileTransaction, type TransactionView } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import React, { useState } from 'react';

export default function FinanceReconciliationPage() {
  const { me } = useAuth();
  const canReconcile = (me?.capabilities ?? []).includes('finance.transaction.reconcile');
  const [target, setTarget] = useState<TransactionView | null>(null);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const action = useAction();

  return (
    <FinanceShell title="Rekonsiliasi" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Transaksi tercatat yang belum dicocokkan dengan mutasi rekening bank atau virtual account.
        </p>
        <TransactionList
          status="recorded"
          reloadKey={reloadKey}
          renderAction={(t) =>
            canReconcile ? (
              <button type="button" onClick={() => setTarget(t)} className={successButton}>
                Rekonsiliasi
              </button>
            ) : null
          }
        />
      </div>
      <ModalCard open={target !== null} onClose={() => setTarget(null)} title="Rekonsiliasi Transaksi" subtitle={target ? `${target.reference_number} • ${formatRupiah(target.amount, target.currency)}` : undefined}>
        {target && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(
                () => reconcileTransaction(target.id, { reconciliation_reference: reference.trim(), reconciliation_note: note.trim() || null }),
                'Transaksi terekonsiliasi.',
                () => {
                  setTarget(null);
                  setReference('');
                  setNote('');
                  setReloadKey((k) => k + 1);
                },
              );
            }}
          >
            <Field label="Referensi mutasi bank / VA" htmlFor="rec-ref">
              <input id="rec-ref" required minLength={3} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Catatan (opsional)" htmlFor="rec-note">
              <textarea id="rec-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
            </Field>
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${successButton} w-full`}>Simpan Rekonsiliasi</button>
          </form>
        )}
      </ModalCard>
    </FinanceShell>
  );
}
