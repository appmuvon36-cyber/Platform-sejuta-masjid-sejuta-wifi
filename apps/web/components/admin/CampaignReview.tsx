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
} from '@/components/portal/Controls';
import { campaignStatusLabel, formatDate, formatDateTime } from '@/lib/api/labels';
import { campaignTone } from '@/lib/api/reviewLabels';
import { useAction } from '@/lib/api/useAction';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import {
  approveCampaign,
  decideCampaign,
  getCampaign,
  listAdminCampaigns,
  type AdminCampaignStatus,
  type AdminCampaignView,
  type CampaignDecision,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Megaphone, Search } from 'lucide-react';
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
