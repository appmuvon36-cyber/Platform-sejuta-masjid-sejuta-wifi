'use client';

import { MosqueManagerContacts } from '@/components/admin/ManagerContacts';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  cardClass,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
  textareaClass,
} from '@/components/portal/Controls';
import { campaignStatusLabel, formatDate, formatDateTime, toLocalInput } from '@/lib/api/labels';
import { campaignTone } from '@/lib/api/reviewLabels';
import { useAction } from '@/lib/api/useAction';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import {
  approveCampaign,
  decideCampaign,
  getCampaign,
  listAdminCampaigns,
  updateAdminCampaign,
  type AdminCampaignStatus,
  type AdminCampaignView,
  type CampaignDecision,
  type CampaignDetailView,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Megaphone, Pencil, Search } from 'lucide-react';
import React, { useState } from 'react';

type Target = CampaignDecision['to_status'];
type Tone = 'success' | 'danger' | 'primary' | 'secondary';
interface Option {
  to: Target;
  label: string;
  permission: 'campaign.review' | 'campaign.publish';
  tone: Tone;
  needsReason: boolean;
}

/**
 * "Setujui" is one action (ADR 0012): it verifies the mosque when still
 * pending, then approves and publishes the campaign. It is offered for
 * campaigns that were filed, sent back for changes, left as drafts by the old
 * flow, or approved but not yet published.
 */
const APPROVABLE = new Set(['draft', 'changes_required', 'under_review', 'approved']);

const OPTIONS: Record<string, Option[]> = {
  under_review: [
    { to: 'changes_required', label: 'Minta Perbaikan', permission: 'campaign.review', tone: 'secondary', needsReason: true },
    { to: 'rejected', label: 'Tolak', permission: 'campaign.review', tone: 'danger', needsReason: true },
  ],
  approved: [{ to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true }],
  published: [
    { to: 'collecting', label: 'Buka Pengumpulan Minat', permission: 'campaign.publish', tone: 'success', needsReason: false },
    { to: 'paused', label: 'Jeda', permission: 'campaign.publish', tone: 'secondary', needsReason: true },
    { to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true },
  ],
  collecting: [
    { to: 'paused', label: 'Jeda', permission: 'campaign.publish', tone: 'secondary', needsReason: true },
    { to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true },
  ],
  paused: [
    { to: 'collecting', label: 'Lanjutkan Pengumpulan', permission: 'campaign.publish', tone: 'success', needsReason: false },
    { to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true },
  ],
  draft: [{ to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true }],
  changes_required: [{ to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true }],
  target_reached: [{ to: 'cancelled', label: 'Batalkan', permission: 'campaign.publish', tone: 'danger', needsReason: true }],
};

/** Closed campaigns are history and are not edited (the API refuses too). */
const CLOSED = new Set(['cancelled', 'rejected', 'expired']);
/** The database locks the target once a campaign has left editing. */
const TARGET_EDITABLE = new Set(['draft', 'changes_required']);

const BUTTON: Record<Tone, string> = {
  success: successButton,
  danger: dangerButton,
  primary: primaryButton,
  secondary: secondaryButton,
};

const FILTERS: ('' | AdminCampaignStatus)[] = [
  '',
  'under_review',
  'approved',
  'published',
  'collecting',
  'paused',
  'target_reached',
  'changes_required',
  'draft',
  'rejected',
  'cancelled',
];

export function CampaignReview({ caps }: { caps: Set<string> }) {
  const [status, setStatus] = useState<'' | AdminCampaignStatus>('under_review');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const list = useResource(
    (signal) => listAdminCampaigns({ status: status || undefined, q: q.length >= 2 ? q : undefined }, signal),
    [status, q],
  );
  const [selected, setSelected] = useState<AdminCampaignView | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6474]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul kampanye atau nama masjid"
            aria-label="Cari kampanye"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | AdminCampaignStatus)}
          aria-label="Filter status kampanye"
          className={`${inputClass} sm:w-56`}
        >
          {FILTERS.map((f) => (
            <option key={f || 'all'} value={f}>
              {f ? campaignStatusLabel(f) : 'Semua status'}
            </option>
          ))}
        </select>
      </div>

      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Tidak ada kampanye pada filter ini." />
      ) : (
        <div className="space-y-2">
          {list.data.map((c) => {
            const pct = Math.min(100, Math.round((c.valid_interest_count / c.target_interest_count) * 100));
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c)}
                className={`${cardClass} w-full text-left flex items-start gap-3 hover:border-[#15803D]`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{c.title}</p>
                    <Badge tone={campaignTone(c.status)}>{campaignStatusLabel(c.status)}</Badge>
                  </div>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                    {c.mosque_name}
                    {c.province_name ? ` · ${c.province_name}` : ''}
                  </p>
                  <div className="h-1.5 rounded-full bg-[#E2E8F0] dark:bg-[#1E3A5F] overflow-hidden">
                    <div className="h-full bg-[#15803D]" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                    {c.valid_interest_count}/{c.target_interest_count} minat valid
                    {c.submitted_at ? ` · diajukan ${formatDate(c.submitted_at)}` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title ?? ''}
        subtitle={selected?.mosque_name}
        maxWidthClass="max-w-2xl"
      >
        {selected && <CampaignDetail key={selected.id} campaignId={selected.id} caps={caps} onChanged={list.reload} />}
      </ModalCard>
    </div>
  );
}

function CampaignDetail({ campaignId, caps, onChanged }: { campaignId: string; caps: Set<string>; onChanged: () => void }) {
  const detail = useResource((signal) => getCampaign(campaignId, signal), [campaignId]);
  const action = useAction();
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);

  if (detail.error) return <ApiErrorPanel error={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <LoadingPanel />;
  const c = detail.data;
  const options = (OPTIONS[c.status] ?? []).filter((o) => caps.has(o.permission));
  const canApprove = APPROVABLE.has(c.status) && caps.has('campaign.review') && caps.has('campaign.publish');

  const approve = () => {
    setReasonMissing(false);
    void action.run(
      () => approveCampaign(c.id),
      'Kampanye disetujui dan langsung terbit. Warga sudah bisa mengisi formulir minat.',
      () => {
        setReason('');
        detail.reload();
        onChanged();
      },
    );
  };

  const decide = (o: Option) => {
    const trimmed = reason.trim();
    const missing = o.needsReason && trimmed.length < 3;
    setReasonMissing(missing);
    if (missing) return;
    void action.run(
      () => decideCampaign(c.id, { to_status: o.to, reason: trimmed || null }),
      `Kampanye: ${campaignStatusLabel(o.to)}.`,
      () => {
        setReason('');
        detail.reload();
        onChanged();
      },
    );
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={campaignTone(c.status)}>{campaignStatusLabel(c.status)}</Badge>
        <span className="text-[#5B6474] dark:text-slate-300">
          {c.valid_interest_count}/{c.target_interest_count} minat valid
        </span>
      </div>
      <p className="font-semibold text-[#102F60] dark:text-white">{c.summary}</p>
      {c.description && <p className="whitespace-pre-line text-[#5B6474] dark:text-slate-300">{c.description}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          ['Diajukan', c.submitted_at],
          ['Disetujui', c.approved_at],
          ['Terbit', c.published_at],
          ['Batas pengumpulan', c.collection_deadline],
        ].map(([label, value]) => (
          <div key={label} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
            <p className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">{label}</p>
            <p className="font-semibold text-[#102F60] dark:text-white">{formatDate(value) || '-'}</p>
          </div>
        ))}
      </div>

      <section className="space-y-1.5">
        <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Dukungan Warga</h3>
        <p className="text-[#5B6474] dark:text-slate-300">Terbuka untuk warga di seluruh Indonesia, tanpa batas wilayah.</p>
      </section>

      {caps.has('campaign.review') && !CLOSED.has(c.status) && (
        <CampaignEditSection
          campaign={c}
          onSaved={() => {
            detail.reload();
            onChanged();
          }}
        />
      )}

      {caps.has('mosque.contact.read') && <MosqueManagerContacts mosqueId={c.mosque_id} />}

      {(canApprove || options.length > 0) && (
        <section className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Keputusan</h3>
          {canApprove && (
            <p className="text-[#5B6474] dark:text-slate-300">
              Setujui akan langsung menerbitkan kampanye di halaman publik. Bila masjid belum terverifikasi, masjid ikut diverifikasi.
            </p>
          )}
          {options.length > 0 && (
            <Field label="Alasan singkat (wajib untuk perbaikan, tolak, jeda, atau batal)" htmlFor="campaign-reason">
              <input id="campaign-reason" maxLength={64} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
            </Field>
          )}
          <FormError message={reasonMissing ? 'Alasan minimal 3 karakter wajib diisi untuk keputusan ini.' : action.error} />
          <div className="flex flex-wrap gap-2">
            {canApprove && (
              <button type="button" disabled={action.busy} onClick={approve} className={successButton}>
                Setujui
              </button>
            )}
            {options.map((o) => (
              <button key={o.to} type="button" disabled={action.busy} onClick={() => decide(o)} className={BUTTON[o.tone]}>
                {o.label}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-1.5">
        <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Riwayat Status</h3>
        {c.events.length === 0 ? (
          <p className="text-[#5B6474]">Belum ada riwayat.</p>
        ) : (
          <ul className="space-y-1.5">
            {c.events.map((e) => (
              <li key={`${e.occurred_at}-${e.to_status}`} className="p-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <p className="font-semibold text-[#102F60] dark:text-white">
                  {e.from_status ? `${campaignStatusLabel(e.from_status)} → ` : ''}
                  {campaignStatusLabel(e.to_status)}
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  {formatDateTime(e.occurred_at)}
                  {e.reason_code ? ` · ${e.reason_code}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * Team Official corrects the mosque's campaign form in any open status, for
 * example to extend the interest collection deadline (ADR 0015). Only changed
 * fields are sent; every change is audited by the API.
 */
function CampaignEditSection({ campaign, onSaved }: { campaign: CampaignDetailView; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(campaign.title);
  const [summary, setSummary] = useState(campaign.summary);
  const [description, setDescription] = useState(campaign.description ?? '');
  const [deadline, setDeadline] = useState(toLocalInput(campaign.collection_deadline));
  const [target, setTarget] = useState(String(campaign.target_interest_count));
  const [invalid, setInvalid] = useState<string | null>(null);
  const action = useAction();
  const targetEditable = TARGET_EDITABLE.has(campaign.status);
  const deadlinePassed = campaign.collection_deadline !== null && new Date(campaign.collection_deadline) <= new Date();

  const reset = () => {
    setTitle(campaign.title);
    setSummary(campaign.summary);
    setDescription(campaign.description ?? '');
    setDeadline(toLocalInput(campaign.collection_deadline));
    setTarget(String(campaign.target_interest_count));
    setInvalid(null);
    action.clearError();
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setInvalid(null);
    const body: Parameters<typeof updateAdminCampaign>[1] = { version: campaign.version };
    if (title.trim() !== campaign.title) body.title = title.trim();
    if (summary.trim() !== campaign.summary) body.summary = summary.trim();
    if (description.trim() !== (campaign.description ?? '')) body.description = description.trim();
    if (deadline && deadline !== toLocalInput(campaign.collection_deadline)) {
      const at = new Date(deadline);
      if (at <= new Date()) {
        setInvalid('Batas pengumpulan harus setelah waktu sekarang.');
        return;
      }
      body.collection_deadline = at.toISOString();
    }
    const targetValue = Number(target);
    if (targetEditable && targetValue !== campaign.target_interest_count) {
      if (!Number.isInteger(targetValue) || targetValue < 1 || targetValue > 10000) {
        setInvalid('Target minat harus bilangan bulat 1 sampai 10.000.');
        return;
      }
      body.target_interest_count = targetValue;
    }
    if (Object.keys(body).length === 1) {
      setInvalid('Belum ada perubahan untuk disimpan.');
      return;
    }
    void action.run(() => updateAdminCampaign(campaign.id, body), 'Form kampanye diperbarui.', () => {
      setOpen(false);
      onSaved();
    });
  };

  if (!open) {
    return (
      <section className="space-y-2">
        {deadlinePassed && (
          <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-[#B45309] dark:text-amber-300 font-semibold">
            Batas pengumpulan minat sudah lewat, warga tidak bisa lagi mendaftar. Perpanjang batasnya lewat Edit Form Kampanye.
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            reset();
            setOpen(true);
          }}
          className={secondaryButton}
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit Form Kampanye
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={save} className="space-y-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F]">
      <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Edit Form Kampanye</h3>
      <Field label="Judul Kampanye *" htmlFor="admin-campaign-title">
        <input
          id="admin-campaign-title"
          required
          minLength={5}
          maxLength={160}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Ringkasan *" htmlFor="admin-campaign-summary">
        <textarea
          id="admin-campaign-summary"
          required
          minLength={10}
          maxLength={500}
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className={textareaClass}
        />
      </Field>
      <Field label="Deskripsi" htmlFor="admin-campaign-description">
        <textarea
          id="admin-campaign-description"
          maxLength={10000}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={textareaClass}
        />
      </Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field
          label="Batas Pengumpulan Minat"
          htmlFor="admin-campaign-deadline"
          hint="Setelah batas ini lewat, warga tidak bisa lagi mendaftar minat."
        >
          <input
            id="admin-campaign-deadline"
            type="datetime-local"
            min={toLocalInput(new Date().toISOString())}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field
          label="Target Minat Rumah Tangga"
          htmlFor="admin-campaign-target"
          hint={targetEditable ? undefined : 'Target terkunci setelah kampanye diajukan.'}
        >
          <input
            id="admin-campaign-target"
            type="number"
            inputMode="numeric"
            min={1}
            max={10000}
            disabled={!targetEditable}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className={`${inputClass} disabled:opacity-60`}
          />
        </Field>
      </div>
      <FormError message={invalid ?? action.error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={action.busy} className={primaryButton}>
          Simpan Perubahan
        </button>
        <button type="button" disabled={action.busy} onClick={() => setOpen(false)} className={secondaryButton}>
          Batal
        </button>
      </div>
    </form>
  );
}
