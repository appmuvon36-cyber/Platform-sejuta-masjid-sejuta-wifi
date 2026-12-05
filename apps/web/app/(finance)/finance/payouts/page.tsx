'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { PaymentPicker } from '@/components/finance/PaymentPicker';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, cardClass, dangerButton, inputClass, primaryButton, secondaryButton, successButton, textareaClass } from '@/components/portal/Controls';
import { formatDate, formatDateTime, formatRupiah, parseRupiahInput } from '@/lib/api/labels';
import { SETTLEMENT_STATUS } from '@/lib/api/financeLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  changeSettlement,
  createSettlement,
  listFinancePartners,
  listSettlements,
  paySettlement,
  updateSettlement,
  type SettlementCreate,
  type SettlementView,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { PlusCircle } from 'lucide-react';
import React, { useState } from 'react';

type Dialog =
  | { kind: 'form'; existing: SettlementView | null }
  | { kind: 'decide'; settlement: SettlementView; decision: 'approve' | 'reject' }
  | { kind: 'pay'; settlement: SettlementView };

export default function FinancePayoutsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const canManage = caps.has('finance.settlement.manage');
  const canApprove = caps.has('finance.settlement.approve');
  const [status, setStatus] = useState('');
  const list = useResource((signal) => listSettlements(status || undefined, signal), [status]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const action = useAction();
  const done = () => {
    setDialog(null);
    list.reload();
  };

  return (
    <FinanceShell title="Payout Mitra" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status settlement" className={`${inputClass} sm:w-56 font-bold`}>
            <option value="">Semua status</option>
            {Object.entries(SETTLEMENT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          {canManage && (
            <button type="button" onClick={() => setDialog({ kind: 'form', existing: null })} className={`${successButton} min-h-[44px]`}>
              <PlusCircle className="w-4 h-4" /> Settlement Baru
            </button>
          )}
        </div>
        {!dialog && <FormError message={action.error} />}
        {list.error ? (
          <ApiErrorPanel error={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <LoadingPanel />
        ) : list.data.length === 0 ? (
          <EmptyPanel title="Belum ada settlement mitra." />
        ) : (
          <div className="space-y-2">
            {list.data.map((s) => {
              const mine = s.prepared_by === me?.actor.id;
              return (
                <div key={s.id} className={`${cardClass} space-y-1.5 text-xs`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{s.settlement_number}</span>
                    <Badge tone={SETTLEMENT_STATUS[s.status].tone}>{SETTLEMENT_STATUS[s.status].label}</Badge>
                  </div>
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{s.partner_name}</p>
                  <p className="text-[#5B6474] dark:text-slate-300">
                    Periode {formatDate(s.period_start)} – {formatDate(s.period_end)} • kontrak {s.contract_reference}
                  </p>
                  <p className="tabular-nums">
                    Bruto {formatRupiah(s.gross_amount, s.currency)} • penyesuaian {formatRupiah(s.adjustments_amount, s.currency)} •{' '}
                    <strong className="text-[#102F60] dark:text-white">neto {formatRupiah(s.net_amount, s.currency)}</strong>
                  </p>
                  {s.note && <p>{s.note}</p>}
                  {s.decision_note && <p className="italic">Catatan keputusan: {s.decision_note}</p>}
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                    Disiapkan {s.prepared_by_name ?? '-'} • {formatDateTime(s.created_at)}
                    {s.approved_at ? ` • disetujui ${formatDateTime(s.approved_at)}` : ''}
                    {s.paid_at ? ` • dibayar ${formatDateTime(s.paid_at)}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {canManage && s.status === 'draft' && (
                      <>
                        <button type="button" onClick={() => setDialog({ kind: 'form', existing: s })} className={secondaryButton}>Ubah</button>
                        <button type="button" disabled={action.busy} onClick={() => void action.run(() => changeSettlement(s.id, 'submit'), 'Settlement diajukan untuk persetujuan.', list.reload)} className={primaryButton}>
                          Ajukan Persetujuan
                        </button>
                      </>
                    )}
                    {canManage && s.status === 'rejected' && (
                      <button type="button" disabled={action.busy} onClick={() => void action.run(() => changeSettlement(s.id, 'reopen'), 'Settlement dibuka kembali sebagai draf.', list.reload)} className={secondaryButton}>
                        Buka Kembali
                      </button>
                    )}
                    {canApprove && s.status === 'submitted' && !mine && (
                      <>
                        <button type="button" onClick={() => setDialog({ kind: 'decide', settlement: s, decision: 'approve' })} className={successButton}>Setujui</button>
                        <button type="button" onClick={() => setDialog({ kind: 'decide', settlement: s, decision: 'reject' })} className={dangerButton}>Tolak</button>
                      </>
                    )}
                    {canManage && s.status === 'approved' && (
                      <button type="button" onClick={() => setDialog({ kind: 'pay', settlement: s })} className={successButton}>Tandai Dibayar</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {dialog?.kind === 'form' && <SettlementForm existing={dialog.existing} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.kind === 'decide' && <DecideDialog settlement={dialog.settlement} decision={dialog.decision} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'pay' && <PayDialog settlement={dialog.settlement} onClose={() => setDialog(null)} onDone={done} />}
    </FinanceShell>
  );
}

function SettlementForm({ existing, onClose, onSaved }: { existing: SettlementView | null; onClose: () => void; onSaved: () => void }) {
  const partners = useResource((signal) => listFinancePartners(signal), [], !existing);
  const [form, setForm] = useState<SettlementCreate>(() =>
    existing
      ? { isp_partner_id: existing.isp_partner_id, period_start: existing.period_start, period_end: existing.period_end, gross_amount: existing.gross_amount, adjustments_amount: existing.adjustments_amount, currency: existing.currency, contract_reference: existing.contract_reference, note: existing.note }
      : { isp_partner_id: '', period_start: '', period_end: '', gross_amount: '', adjustments_amount: '0', currency: 'IDR', contract_reference: '', note: null },
  );
  const action = useAction();
  const set = <K extends keyof SettlementCreate>(k: K, v: SettlementCreate[K]) => setForm((f) => ({ ...f, [k]: v }));
  const adjustments = (text: string) => {
    const negative = text.trim().startsWith('-');
    const value = parseRupiahInput(text) || '0';
    return negative ? `-${value}` : value;
  };

  return (
    <ModalCard open onClose={onClose} title={existing ? 'Ubah Settlement' : 'Settlement Mitra Baru'} subtitle="Tarif dan komisi mengikuti kontrak mitra; nominal dimasukkan sesuai dokumen kontrak.">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const body = { ...form, gross_amount: parseRupiahInput(String(form.gross_amount)), adjustments_amount: adjustments(String(form.adjustments_amount ?? '0')), note: form.note?.trim() || null, contract_reference: form.contract_reference.trim() };
          void action.run(
            () => {
              if (!existing) return createSettlement(body);
              const { isp_partner_id: _partner, ...update } = body;
              return updateSettlement(existing.id, update);
            },
            'Settlement disimpan sebagai draf.',
            onSaved,
          );
        }}
      >
        {!existing && (
          <Field label="Mitra ISP" htmlFor="st-partner">
            <select id="st-partner" required value={form.isp_partner_id} onChange={(e) => set('isp_partner_id', e.target.value)} className={inputClass}>
              <option value="">Pilih mitra</option>
              {(partners.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Field label="Periode mulai" htmlFor="st-start">
            <input id="st-start" type="date" required value={form.period_start} onChange={(e) => set('period_start', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Periode akhir" htmlFor="st-end">
            <input id="st-end" type="date" required min={form.period_start} value={form.period_end} onChange={(e) => set('period_end', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Nilai bruto (Rp)" htmlFor="st-gross">
            <input id="st-gross" required inputMode="decimal" value={String(form.gross_amount)} onChange={(e) => set('gross_amount', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Penyesuaian (Rp, boleh negatif)" htmlFor="st-adj">
            <input id="st-adj" inputMode="decimal" value={String(form.adjustments_amount ?? '0')} onChange={(e) => set('adjustments_amount', e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Referensi kontrak" htmlFor="st-contract">
          <input id="st-contract" required minLength={3} maxLength={120} value={form.contract_reference} onChange={(e) => set('contract_reference', e.target.value)} className={inputClass} />
        </Field>
        <Field label="Catatan (opsional)" htmlFor="st-note">
          <textarea id="st-note" rows={2} maxLength={1000} value={form.note ?? ''} onChange={(e) => set('note', e.target.value)} className={textareaClass} />
        </Field>
        {partners.error ? <ApiErrorPanel error={partners.error} onRetry={partners.reload} /> : null}
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan Draf</button>
      </form>
    </ModalCard>
  );
}

function DecideDialog({ settlement, decision, onClose, onDone }: { settlement: SettlementView; decision: 'approve' | 'reject'; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const action = useAction();
  return (
    <ModalCard open onClose={onClose} title={decision === 'approve' ? 'Setujui Settlement' : 'Tolak Settlement'} subtitle={`${settlement.settlement_number} • neto ${formatRupiah(settlement.net_amount, settlement.currency)}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(() => changeSettlement(settlement.id, decision, note.trim() || null), decision === 'approve' ? 'Settlement disetujui.' : 'Settlement ditolak.', onDone);
        }}
      >
        <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px]">
          Persetujuan independen: penyusun settlement tidak dapat memutuskan settlement-nya sendiri.
        </p>
        <Field label={decision === 'reject' ? 'Alasan penolakan' : 'Catatan (opsional)'} htmlFor="st-decision-note">
          <textarea id="st-decision-note" rows={3} required={decision === 'reject'} minLength={decision === 'reject' ? 3 : undefined} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
        </Field>
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${decision === 'approve' ? successButton : dangerButton} w-full`}>Simpan Keputusan</button>
      </form>
    </ModalCard>
  );
}

function PayDialog({ settlement, onClose, onDone }: { settlement: SettlementView; onClose: () => void; onDone: () => void }) {
  const [transactionId, setTransactionId] = useState('');
  const action = useAction();
  return (
    <ModalCard open onClose={onClose} title="Tandai Settlement Dibayar" subtitle={`${settlement.settlement_number} • neto ${formatRupiah(settlement.net_amount, settlement.currency)}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(() => paySettlement(settlement.id, transactionId), 'Settlement ditandai dibayar.', onDone);
        }}
      >
        <PaymentPicker direction="outflow" category="partner_settlement" amount={settlement.net_amount} value={transactionId} onChange={setTransactionId} />
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy || !transactionId} className={`${successButton} w-full`}>Simpan</button>
      </form>
    </ModalCard>
  );
}
