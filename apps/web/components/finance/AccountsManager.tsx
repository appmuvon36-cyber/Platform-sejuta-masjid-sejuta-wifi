'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, inputClass, primaryButton, secondaryButton, textareaClass } from '@/components/portal/Controls';
import { formatRupiah } from '@/lib/api/labels';
import { ACCOUNT_TYPE_LABELS } from '@/lib/api/financeLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { createLedgerAccount, listLedgerAccounts, updateLedgerAccount, type AccountCreate, type AccountView } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Plus } from 'lucide-react';
import React, { useState } from 'react';

/** Chart of ledger accounts with balances; operators with finance.account.manage can maintain it. */
export function AccountsManager({ canManage }: { canManage: boolean }) {
  const accounts = useResource((signal) => listLedgerAccounts(signal), []);
  const [editing, setEditing] = useState<{ existing: AccountView | null; input: AccountCreate; status: 'active' | 'inactive' } | null>(null);
  const action = useAction();

  return (
    <div className="space-y-3">
      {canManage && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setEditing({ existing: null, status: 'active', input: { code: '', name: '', account_type: 'asset', currency: 'IDR', description: null } })} className={primaryButton}>
            <Plus className="w-4 h-4" /> Akun Baru
          </button>
        </div>
      )}
      {accounts.error ? (
        <ApiErrorPanel error={accounts.error} onRetry={accounts.reload} />
      ) : !accounts.data ? (
        <LoadingPanel />
      ) : accounts.data.length === 0 ? (
        <EmptyPanel title="Bagan akun masih kosong. Tambahkan akun bank, pendapatan dan beban terlebih dahulu." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646]">
          <table className="w-full text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-[#0F1F3A] text-left text-[#5B6474] dark:text-slate-300">
              <tr>
                <th className="p-3 font-semibold">Kode</th>
                <th className="p-3 font-semibold">Nama</th>
                <th className="p-3 font-semibold">Jenis</th>
                <th className="p-3 font-semibold text-right">Debit</th>
                <th className="p-3 font-semibold text-right">Kredit</th>
                <th className="p-3 font-semibold text-right">Saldo</th>
                {canManage && <th className="p-3" />}
              </tr>
            </thead>
            <tbody>
              {accounts.data.map((a) => (
                <tr key={a.id} className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <td className="p-3 font-mono">{a.code}</td>
                  <td className="p-3">
                    <span className="font-semibold text-[#102F60] dark:text-white">{a.name}</span>{' '}
                    {a.status === 'inactive' && <Badge tone="slate">Nonaktif</Badge>}
                  </td>
                  <td className="p-3">{ACCOUNT_TYPE_LABELS[a.account_type]}</td>
                  <td className="p-3 text-right tabular-nums">{formatRupiah(a.debit_total, a.currency)}</td>
                  <td className="p-3 text-right tabular-nums">{formatRupiah(a.credit_total, a.currency)}</td>
                  <td className="p-3 text-right tabular-nums font-bold">{formatRupiah(a.balance, a.currency)}</td>
                  {canManage && (
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => setEditing({ existing: a, status: a.status, input: { code: a.code, name: a.name, account_type: a.account_type, currency: a.currency, description: a.description } })}
                        className="font-bold text-[#1769C2] underline"
                      >
                        Ubah
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ModalCard open={editing !== null} onClose={() => setEditing(null)} title={editing?.existing ? 'Ubah Akun Ledger' : 'Akun Ledger Baru'} subtitle={editing?.existing ? 'Kode dan jenis akun tidak dapat diubah setelah dibuat.' : undefined}>
        {editing && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const description = editing.input.description?.trim() || null;
              void action.run(
                () =>
                  editing.existing
                    ? updateLedgerAccount(editing.existing.id, { name: editing.input.name.trim(), status: editing.status, description })
                    : createLedgerAccount({ ...editing.input, name: editing.input.name.trim(), description }),
                'Akun ledger disimpan.',
                () => {
                  setEditing(null);
                  accounts.reload();
                },
              );
            }}
          >
            {!editing.existing && (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Kode akun" htmlFor="acc-code" hint="3–10 digit angka.">
                  <input id="acc-code" required pattern="[0-9]{3,10}" value={editing.input.code} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, code: e.target.value } })} className={inputClass} />
                </Field>
                <Field label="Jenis" htmlFor="acc-type">
                  <select id="acc-type" value={editing.input.account_type} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, account_type: e.target.value as AccountCreate['account_type'] } })} className={inputClass}>
                    {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <Field label="Nama akun" htmlFor="acc-name">
              <input id="acc-name" required minLength={3} maxLength={120} value={editing.input.name} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, name: e.target.value } })} className={inputClass} />
            </Field>
            <Field label="Deskripsi (opsional)" htmlFor="acc-desc">
              <textarea id="acc-desc" rows={2} maxLength={500} value={editing.input.description ?? ''} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, description: e.target.value } })} className={textareaClass} />
            </Field>
            {editing.existing && (
              <Field label="Status" htmlFor="acc-status">
                <select id="acc-status" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'active' | 'inactive' })} className={inputClass}>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </Field>
            )}
            <FormError message={action.error} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={secondaryButton}>Batal</button>
              <button type="submit" disabled={action.busy} className={primaryButton}>Simpan</button>
            </div>
          </form>
        )}
      </ModalCard>
    </div>
  );
}
