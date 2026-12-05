'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { PaymentPicker } from '@/components/finance/PaymentPicker';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, cardClass, dangerButton, inputClass, primaryButton, secondaryButton, successButton, textareaClass } from '@/components/portal/Controls';
import { formatDate, formatRupiah, parseRupiahInput, todayIso } from '@/lib/api/labels';
import { INVOICE_STATUS, INVOICE_TYPE, PARTY_TYPE } from '@/lib/api/financeLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  adminListAgreements,
  createInvoice,
  issueInvoice,
  listAdCampaigns,
  listInvoices,
  payInvoice,
  updateInvoice,
  voidInvoice,
  type InvoiceInput,
  type InvoiceView,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { PlusCircle } from 'lucide-react';
import React, { useState } from 'react';

type Dialog = { kind: 'form'; existing: InvoiceView | null } | { kind: 'pay'; invoice: InvoiceView } | { kind: 'void'; invoice: InvoiceView };

export default function FinanceInvoicesPage() {
  const { me } = useAuth();
  const canManage = (me?.capabilities ?? []).includes('finance.invoice.manage');
  const [status, setStatus] = useState('');
  const list = useResource((signal) => listInvoices(status || undefined, signal), [status]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const action = useAction();
  const done = () => {
    setDialog(null);
    list.reload();
  };

  return (
    <FinanceShell title="Invoice & Tagihan" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status invoice" className={`${inputClass} sm:w-56 font-bold`}>
            <option value="">Semua status</option>
            {Object.entries(INVOICE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          {canManage && (
            <button type="button" onClick={() => setDialog({ kind: 'form', existing: null })} className={`${successButton} min-h-[44px]`}>
              <PlusCircle className="w-4 h-4" /> Invoice Baru
            </button>
          )}
        </div>
        {!dialog && <FormError message={action.error} />}
        {list.error ? (
          <ApiErrorPanel error={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <LoadingPanel />
        ) : list.data.length === 0 ? (
          <EmptyPanel title="Belum ada invoice." />
        ) : (
          <div className="space-y-2">
            {list.data.map((inv) => (
              <div key={inv.id} className={`${cardClass} space-y-1.5 text-xs`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{inv.invoice_number}</span>
                  <Badge tone={INVOICE_STATUS[inv.status].tone}>{INVOICE_STATUS[inv.status].label}</Badge>
                  <Badge tone="slate">{INVOICE_TYPE[inv.invoice_type]}</Badge>
                </div>
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white">
                  {inv.party_name} <span className="font-semibold text-[#5B6474]">({PARTY_TYPE[inv.party_type]})</span>
                </p>
                <p>{inv.description}</p>
                <p className="tabular-nums">
                  Subtotal {formatRupiah(inv.subtotal, inv.currency)} • pajak {formatRupiah(inv.tax, inv.currency)} •{' '}
                  <strong className="text-[#102F60] dark:text-white">total {formatRupiah(inv.total, inv.currency)}</strong>
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  Terbit {formatDate(inv.issue_date)} • jatuh tempo {formatDate(inv.due_date)}
                  {inv.void_reason ? ` • dibatalkan: ${inv.void_reason}` : ''}
                </p>
                {canManage && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {inv.status === 'draft' && (
                      <>
                        <button type="button" onClick={() => setDialog({ kind: 'form', existing: inv })} className={secondaryButton}>Ubah</button>
                        <button type="button" disabled={action.busy} onClick={() => void action.run(() => issueInvoice(inv.id), 'Invoice diterbitkan.', list.reload)} className={primaryButton}>
                          Terbitkan
                        </button>
                      </>
                    )}
                    {inv.status === 'issued' && (
                      <button type="button" onClick={() => setDialog({ kind: 'pay', invoice: inv })} className={successButton}>Catat Pelunasan</button>
                    )}
                    {(inv.status === 'draft' || inv.status === 'issued') && (
                      <button type="button" onClick={() => setDialog({ kind: 'void', invoice: inv })} className={dangerButton}>Batalkan</button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {dialog?.kind === 'form' && <InvoiceForm existing={dialog.existing} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.kind === 'pay' && <PayInvoice invoice={dialog.invoice} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'void' && <VoidInvoice invoice={dialog.invoice} onClose={() => setDialog(null)} onDone={done} />}
    </FinanceShell>
  );
}

function InvoiceForm({ existing, onClose, onSaved }: { existing: InvoiceView | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<InvoiceInput>(() =>
    existing
      ? { invoice_type: existing.invoice_type, party_type: existing.party_type, party_name: existing.party_name, sponsorship_id: existing.sponsorship_id, ad_campaign_id: existing.ad_campaign_id, issue_date: existing.issue_date, due_date: existing.due_date, subtotal: existing.subtotal, tax: existing.tax, currency: existing.currency, description: existing.description }
      : { invoice_type: 'sponsorship', party_type: 'sponsor', party_name: '', sponsorship_id: null, ad_campaign_id: null, issue_date: todayIso(), due_date: todayIso(), subtotal: '', tax: '0', currency: 'IDR', description: '' },
  );
  const agreements = useResource((signal) => adminListAgreements({}, signal), [], form.invoice_type === 'sponsorship');
  const ads = useResource((signal) => listAdCampaigns(undefined, signal), [], form.invoice_type === 'advertising');
  const action = useAction();
  const set = <K extends keyof InvoiceInput>(k: K, v: InvoiceInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <ModalCard open onClose={onClose} title={existing ? 'Ubah Invoice' : 'Invoice Baru'} maxWidthClass="max-w-xl">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const body: InvoiceInput = {
            ...form,
            subtotal: parseRupiahInput(String(form.subtotal)),
            tax: parseRupiahInput(String(form.tax ?? '0')) || '0',
            sponsorship_id: form.invoice_type === 'sponsorship' ? form.sponsorship_id : null,
            ad_campaign_id: form.invoice_type === 'advertising' ? form.ad_campaign_id : null,
            party_name: form.party_name.trim(),
            description: form.description.trim(),
          };
          void action.run(() => (existing ? updateInvoice(existing.id, body) : createInvoice(body)), 'Invoice disimpan sebagai draf.', onSaved);
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <Field label="Jenis invoice" htmlFor="inv-type">
            <select id="inv-type" value={form.invoice_type} onChange={(e) => set('invoice_type', e.target.value as InvoiceInput['invoice_type'])} className={inputClass}>
              {Object.entries(INVOICE_TYPE).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Jenis pihak" htmlFor="inv-party-type">
            <select id="inv-party-type" value={form.party_type} onChange={(e) => set('party_type', e.target.value as InvoiceInput['party_type'])} className={inputClass}>
              {Object.entries(PARTY_TYPE).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
        {form.invoice_type === 'sponsorship' && (
          <Field label="Perjanjian sponsorship" htmlFor="inv-agreement">
            <select
              id="inv-agreement"
              required
              value={form.sponsorship_id ?? ''}
              onChange={(e) => {
                const a = agreements.data?.find((x) => x.id === e.target.value);
                setForm((f) => ({ ...f, sponsorship_id: e.target.value || null, party_name: a?.sponsor_name ?? f.party_name }));
              }}
              className={inputClass}
            >
              <option value="">Pilih perjanjian</option>
              {(agreements.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>{a.agreement_number} • {a.sponsor_name}</option>
              ))}
            </select>
          </Field>
        )}
        {form.invoice_type === 'advertising' && (
          <Field label="Kampanye iklan" htmlFor="inv-ad">
            <select
              id="inv-ad"
              required
              value={form.ad_campaign_id ?? ''}
              onChange={(e) => {
                const c = ads.data?.find((x) => x.id === e.target.value);
                setForm((f) => ({ ...f, ad_campaign_id: e.target.value || null, party_name: c?.advertiser_name ?? f.party_name }));
              }}
              className={inputClass}
            >
              <option value="">Pilih kampanye iklan</option>
              {(ads.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.name} • {c.advertiser_name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Nama pihak" htmlFor="inv-party">
          <input id="inv-party" required minLength={2} maxLength={200} value={form.party_name} onChange={(e) => set('party_name', e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Tanggal terbit" htmlFor="inv-issue">
            <input id="inv-issue" type="date" required value={form.issue_date} onChange={(e) => set('issue_date', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Jatuh tempo" htmlFor="inv-due">
            <input id="inv-due" type="date" required min={form.issue_date} value={form.due_date} onChange={(e) => set('due_date', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Subtotal (Rp)" htmlFor="inv-subtotal">
            <input id="inv-subtotal" required inputMode="decimal" value={String(form.subtotal)} onChange={(e) => set('subtotal', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Pajak (Rp)" htmlFor="inv-tax">
            <input id="inv-tax" inputMode="decimal" value={String(form.tax ?? '0')} onChange={(e) => set('tax', e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Keterangan" htmlFor="inv-desc">
          <textarea id="inv-desc" rows={2} required minLength={3} maxLength={500} value={form.description} onChange={(e) => set('description', e.target.value)} className={textareaClass} />
        </Field>
        {agreements.error ? <ApiErrorPanel error={agreements.error} onRetry={agreements.reload} /> : null}
        {ads.error ? <ApiErrorPanel error={ads.error} onRetry={ads.reload} /> : null}
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan Draf</button>
      </form>
    </ModalCard>
  );
}

function PayInvoice({ invoice, onClose, onDone }: { invoice: InvoiceView; onClose: () => void; onDone: () => void }) {
  const [transactionId, setTransactionId] = useState('');
  const action = useAction();
  return (
    <ModalCard open onClose={onClose} title="Catat Pelunasan Invoice" subtitle={`${invoice.invoice_number} • total ${formatRupiah(invoice.total, invoice.currency)}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(() => payInvoice(invoice.id, transactionId), 'Invoice lunas.', onDone);
        }}
      >
        <PaymentPicker direction="inflow" amount={invoice.total} value={transactionId} onChange={setTransactionId} />
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy || !transactionId} className={`${successButton} w-full`}>Simpan</button>
      </form>
    </ModalCard>
  );
}

function VoidInvoice({ invoice, onClose, onDone }: { invoice: InvoiceView; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const action = useAction();
  return (
    <ModalCard open onClose={onClose} title="Batalkan Invoice" subtitle={invoice.invoice_number}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(() => voidInvoice(invoice.id, reason.trim()), 'Invoice dibatalkan.', onDone);
        }}
      >
        <Field label="Alasan pembatalan" htmlFor="void-reason">
          <textarea id="void-reason" rows={3} required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
        </Field>
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${dangerButton} w-full`}>Batalkan Invoice</button>
      </form>
    </ModalCard>
  );
}
