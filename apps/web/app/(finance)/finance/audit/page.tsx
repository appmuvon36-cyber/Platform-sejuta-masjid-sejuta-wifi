'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { JournalCard } from '@/components/finance/JournalCard';
import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, Tabs, cardClass, dangerButton, inputClass, primaryButton, secondaryButton, successButton, textareaClass } from '@/components/portal/Controls';
import { formatDate, formatDateTime, formatRupiah, parseRupiahInput, todayIso } from '@/lib/api/labels';
import { ADJUSTMENT_STATUS } from '@/lib/api/financeLabels';
import { useAction } from '@/lib/api/useAction';
import { usePagedList } from '@/lib/api/usePagedList';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  decideLedgerAdjustment,
  listJournals,
  listLedgerAccounts,
  listLedgerAdjustments,
  newIdempotencyKey,
  requestLedgerAdjustment,
  type AdjustmentView,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

type Tab = 'KOREKSI' | 'JURNAL';

export default function FinanceAuditPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const [tab, setTab] = useState<Tab>('KOREKSI');

  return (
    <FinanceShell title="Audit & Kepatuhan" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <Tabs<Tab> value={tab} onChange={setTab} options={[{ id: 'KOREKSI', label: 'Koreksi & Pembalikan' }, { id: 'JURNAL', label: 'Jurnal Ledger' }]} />
        {tab === 'KOREKSI' ? (
          <Adjustments canRequest={caps.has('finance.ledger_adjustment.request')} canApprove={caps.has('finance.ledger_adjustment.approve')} selfId={me?.actor.id ?? null} />
        ) : (
          <Journals />
        )}
      </div>
    </FinanceShell>
  );
}

function Adjustments({ canRequest, canApprove, selfId }: { canRequest: boolean; canApprove: boolean; selfId: string | null }) {
  const [status, setStatus] = useState('pending');
  const list = useResource((signal) => listLedgerAdjustments(status || undefined, signal), [status]);
  const [deciding, setDeciding] = useState<{ adjustment: AdjustmentView; action: 'approve' | 'reject' } | null>(null);
  const [creating, setCreating] = useState(false);
  const [note, setNote] = useState('');
  const action = useAction();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status koreksi" className={`${inputClass} sm:w-56 font-bold`}>
          <option value="">Semua status</option>
          {Object.entries(ADJUSTMENT_STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        {canRequest && (
          <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
            <Plus className="w-4 h-4" /> Ajukan Koreksi
          </button>
        )}
      </div>
      {!deciding && <FormError message={action.error} />}
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Tidak ada koreksi ledger." />
      ) : (
        <div className="space-y-2">
          {list.data.map((a) => {
            const mine = a.requested_by === selfId;
            return (
              <div key={a.id} className={`${cardClass} space-y-1.5 text-xs`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{a.adjustment_number}</span>
                  <Badge tone={ADJUSTMENT_STATUS[a.status].tone}>{ADJUSTMENT_STATUS[a.status].label}</Badge>
                  <Badge tone="slate">{a.adjustment_type === 'reversal' ? 'Pembalikan' : 'Koreksi'}</Badge>
                </div>
                {a.transaction_id && (
                  <p>
                    Transaksi:{' '}
                    <Link href={`/finance/transactions/${a.transaction_id}`} className="font-bold text-[#1769C2] underline">
                      {a.transaction_reference ?? a.transaction_id}
                    </Link>
                  </p>
                )}
                <p>{a.reason}</p>
                <p className="text-[#5B6474] dark:text-slate-300">Bukti: {a.evidence_reference} • tanggal posting {formatDate(a.posting_date)}</p>
                {a.lines.length > 0 && (
                  <ul className="space-y-0.5">
                    {a.lines.map((l, i) => (
                      <li key={`${l.account_id}-${i}`} className="tabular-nums">
                        {l.account_code} • {l.account_name}: {Number(l.debit) > 0 ? `D ${formatRupiah(l.debit, a.currency)}` : `K ${formatRupiah(l.credit, a.currency)}`}
                      </li>
                    ))}
                  </ul>
                )}
                {a.decision_note && <p className="italic">Catatan keputusan: {a.decision_note}</p>}
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  Diajukan {a.requested_by_name ?? '-'} • {formatDateTime(a.created_at)}
                  {a.decided_at ? ` • diputuskan ${a.decided_by_name ?? '-'} ${formatDateTime(a.decided_at)}` : ''}
                </p>
                {a.status === 'pending' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {canApprove && !mine && (
                      <>
                        <button type="button" onClick={() => setDeciding({ adjustment: a, action: 'approve' })} className={successButton}>Setujui & Posting</button>
                        <button type="button" onClick={() => setDeciding({ adjustment: a, action: 'reject' })} className={dangerButton}>Tolak</button>
                      </>
                    )}
                    {mine && (
                      <button type="button" disabled={action.busy} onClick={() => void action.run(() => decideLedgerAdjustment(a.id, 'cancel'), 'Permintaan dibatalkan.', list.reload)} className={secondaryButton}>
                        Batalkan
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <ModalCard open={deciding !== null} onClose={() => setDeciding(null)} title={deciding?.action === 'approve' ? 'Setujui Koreksi Ledger' : 'Tolak Koreksi Ledger'} subtitle={deciding?.adjustment.adjustment_number}>
        {deciding && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(() => decideLedgerAdjustment(deciding.adjustment.id, deciding.action, note.trim() || null), deciding.action === 'approve' ? 'Koreksi disetujui dan jurnal diposting.' : 'Koreksi ditolak.', () => {
                setDeciding(null);
                setNote('');
                list.reload();
              });
            }}
          >
            <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px]">
              Persetujuan ganda: pengaju tidak dapat menyetujui koreksinya sendiri. Jurnal yang diposting bersifat permanen.
            </p>
            <Field label={deciding.action === 'reject' ? 'Alasan penolakan' : 'Catatan (opsional)'} htmlFor="adj-note">
              <textarea id="adj-note" rows={3} required={deciding.action === 'reject'} minLength={deciding.action === 'reject' ? 3 : undefined} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
            </Field>
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${deciding.action === 'approve' ? successButton : dangerButton} w-full`}>Simpan Keputusan</button>
          </form>
        )}
      </ModalCard>
      {creating && (
        <CorrectionForm
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            list.reload();
          }}
        />
      )}
    </>
  );
}

interface Line {
  account_id: string;
  side: 'debit' | 'credit';
  amount: string;
}

function CorrectionForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const accounts = useResource((signal) => listLedgerAccounts(signal), []);
  const [postingDate, setPostingDate] = useState(todayIso);
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [lines, setLines] = useState<Line[]>([
    { account_id: '', side: 'debit', amount: '' },
    { account_id: '', side: 'credit', amount: '' },
  ]);
  const [key] = useState(newIdempotencyKey);
  const action = useAction();
  const total = (side: 'debit' | 'credit') => lines.filter((l) => l.side === side).reduce((s, l) => s + Number(parseRupiahInput(l.amount) || 0), 0);
  const balanced = total('debit') > 0 && total('debit') === total('credit');
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  return (
    <ModalCard open onClose={onClose} title="Ajukan Koreksi Ledger" subtitle="Jurnal koreksi diposting setelah disetujui petugas lain." maxWidthClass="max-w-2xl">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(
            () =>
              requestLedgerAdjustment(
                {
                  adjustment_type: 'correction',
                  transaction_id: null,
                  currency: 'IDR',
                  posting_date: postingDate,
                  reason: reason.trim(),
                  evidence_reference: evidence.trim(),
                  lines: lines.map((l) => {
                    const amount = parseRupiahInput(l.amount);
                    return { account_id: l.account_id, debit: l.side === 'debit' ? amount : '0', credit: l.side === 'credit' ? amount : '0' };
                  }),
                },
                key,
              ),
            'Koreksi diajukan dan menunggu persetujuan.',
            onDone,
          );
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Field label="Tanggal posting" htmlFor="cor-date">
            <input id="cor-date" type="date" required value={postingDate} onChange={(e) => setPostingDate(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Referensi bukti" htmlFor="cor-evidence">
            <input id="cor-evidence" required minLength={3} maxLength={200} value={evidence} onChange={(e) => setEvidence(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Alasan (min. 10 karakter)" htmlFor="cor-reason">
          <textarea id="cor-reason" rows={2} required minLength={10} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
        </Field>
        <div className="space-y-2">
          <p className="text-xs font-bold">Baris jurnal</p>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-center">
              <select aria-label={`Akun baris ${i + 1}`} required value={l.account_id} onChange={(e) => setLine(i, { account_id: e.target.value })} className={`${inputClass} col-span-12 sm:col-span-5`}>
                <option value="">Pilih akun</option>
                {(accounts.data ?? []).filter((a) => a.status === 'active').map((a) => (
                  <option key={a.id} value={a.id}>{a.code} • {a.name}</option>
                ))}
              </select>
              <select aria-label={`Sisi baris ${i + 1}`} value={l.side} onChange={(e) => setLine(i, { side: e.target.value as Line['side'] })} className={`${inputClass} col-span-4 sm:col-span-2`}>
                <option value="debit">Debit</option>
                <option value="credit">Kredit</option>
              </select>
              <input aria-label={`Nominal baris ${i + 1}`} required inputMode="decimal" placeholder="Nominal" value={l.amount} onChange={(e) => setLine(i, { amount: e.target.value })} className={`${inputClass} col-span-6 sm:col-span-4`} />
              <button
                type="button"
                aria-label={`Hapus baris ${i + 1}`}
                disabled={lines.length <= 2}
                onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
                className="col-span-2 sm:col-span-1 min-h-[40px] rounded-xl text-red-600 disabled:opacity-30 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button type="button" disabled={lines.length >= 50} onClick={() => setLines((ls) => [...ls, { account_id: '', side: 'debit', amount: '' }])} className={secondaryButton}>
            <Plus className="w-4 h-4" /> Tambah baris
          </button>
          <p className={`text-xs font-bold tabular-nums ${balanced ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
            Debit {formatRupiah(String(total('debit')))} • Kredit {formatRupiah(String(total('credit')))} {balanced ? '• seimbang' : '• belum seimbang'}
          </p>
        </div>
        {accounts.error ? <ApiErrorPanel error={accounts.error} onRetry={accounts.reload} /> : null}
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy || !balanced} className={`${primaryButton} w-full`}>Ajukan Koreksi</button>
      </form>
    </ModalCard>
  );
}

function Journals() {
  const list = usePagedList((cursor, signal) => listJournals(cursor, signal), []);
  if (list.error) return <ApiErrorPanel error={list.error} onRetry={list.reload} />;
  if (list.loading && list.items.length === 0) return <LoadingPanel />;
  if (list.items.length === 0) return <EmptyPanel title="Belum ada jurnal diposting." />;
  return (
    <div className="space-y-2">
      {list.items.map((j) => (
        <JournalCard key={j.id} journal={j} />
      ))}
      {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}
    </div>
  );
}
