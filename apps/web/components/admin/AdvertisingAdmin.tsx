'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  Tabs,
  cardClass,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
  textareaClass,
} from '@/components/portal/Controls';
import { formatDateTime, formatRupiah, parseRupiahInput } from '@/lib/api/labels';
import { AD_OBJECTIVE, AD_STATUS, PAGE_CONTEXT, PLACEMENT_FORMAT } from '@/lib/api/sponsorLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import {
  addAdCreative,
  changeAdCampaignState,
  createAdCampaign,
  createAdvertiser,
  createPlacement,
  deleteAdCreative,
  getAdCampaign,
  linkAdPlacement,
  listAdCampaigns,
  listAdvertisers,
  listPlacements,
  listPublishedRegions,
  reviewAdCampaign,
  submitAdCampaign,
  unlinkAdPlacement,
  updateAdCampaign,
  updateAdvertiser,
  updatePlacement,
  verifyAdvertiser,
  type AdCampaignCreate,
  type AdCampaignView,
  type AdvertiserInput,
  type AdvertiserView,
  type CreativeInput,
  type PlacementCreate,
  type PlacementView,
  type ReviewDecision,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

type Tab = 'KAMPANYE' | 'PENGIKLAN' | 'SLOT';

const ADVERTISER_STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' }> = {
  pending: { label: 'Menunggu Verifikasi', tone: 'amber' },
  verified: { label: 'Terverifikasi', tone: 'green' },
  suspended: { label: 'Ditangguhkan', tone: 'red' },
};

/** "2026-12-05T10:00:00Z" to a value for <input type="datetime-local"> in local time. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

export function AdvertisingAdmin({ caps }: { caps: Set<string> }) {
  const canRead = caps.has('advertising.campaign.read');
  const [tab, setTab] = useState<Tab>('KAMPANYE');
  if (!canRead) return <EmptyPanel title="Akun Anda tidak memiliki izin modul iklan." />;
  return (
    <div className="space-y-4">
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { id: 'KAMPANYE', label: 'Kampanye Iklan' },
          { id: 'PENGIKLAN', label: 'Pengiklan' },
          { id: 'SLOT', label: 'Slot Iklan' },
        ]}
      />
      {tab === 'KAMPANYE' && (
        <CampaignsTab
          canManage={caps.has('advertising.campaign.manage')}
          canReview={caps.has('advertising.campaign.review')}
          canPublish={caps.has('advertising.campaign.publish')}
        />
      )}
      {tab === 'PENGIKLAN' && <AdvertisersTab canManage={caps.has('advertising.campaign.manage')} canReview={caps.has('advertising.campaign.review')} />}
      {tab === 'SLOT' && <PlacementsTab canManage={caps.has('advertising.placement.manage')} />}
    </div>
  );
}

function CampaignsTab({ canManage, canReview, canPublish }: { canManage: boolean; canReview: boolean; canPublish: boolean }) {
  const [status, setStatus] = useState('');
  const list = useResource((signal) => listAdCampaigns(status || undefined, signal), [status]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ id: string | null; value: AdCampaignView | null } | null>(null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status iklan" className={`${inputClass} sm:w-56 font-bold`}>
          <option value="">Semua status</option>
          {Object.entries(AD_STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        {canManage && (
          <button type="button" onClick={() => setForm({ id: null, value: null })} className={primaryButton}>
            <Plus className="w-4 h-4" /> Kampanye Iklan Baru
          </button>
        )}
      </div>
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Belum ada kampanye iklan." />
      ) : (
        <div className="space-y-2">
          {list.data.map((c) => (
            <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className={`${cardClass} w-full text-left space-y-1 text-xs hover:border-[#15803D]`}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[#102F60] dark:text-white">{c.name}</strong>
                <Badge tone={AD_STATUS[c.status].tone}>{AD_STATUS[c.status].label}</Badge>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">
                {c.advertiser_name} • {AD_OBJECTIVE[c.objective]} • anggaran {formatRupiah(c.budget, c.currency)}
              </p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {formatDateTime(c.start_at)} – {formatDateTime(c.end_at)} • {c.metrics.impressions} tayangan • {c.metrics.clicks} klik • CTR {c.metrics.ctr_percent}%
              </p>
            </button>
          ))}
        </div>
      )}
      {form && (
        <CampaignForm
          existing={form.value}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            setForm(null);
            list.reload();
            setOpenId(id);
          }}
        />
      )}
      {openId && (
        <CampaignDialog
          adId={openId}
          canManage={canManage}
          canReview={canReview}
          canPublish={canPublish}
          onEdit={(c) => {
            setOpenId(null);
            setForm({ id: c.id, value: c });
          }}
          onClose={() => setOpenId(null)}
          onChanged={list.reload}
        />
      )}
    </>
  );
}

function CampaignForm({ existing, onClose, onSaved }: { existing: AdCampaignView | null; onClose: () => void; onSaved: (id: string) => void }) {
  const advertisers = useResource((signal) => listAdvertisers(undefined, signal), [], !existing);
  const [form, setForm] = useState<AdCampaignCreate>(() =>
    existing
      ? { advertiser_id: existing.advertiser_id, name: existing.name, objective: existing.objective, budget: existing.budget, start_at: toLocalInput(existing.start_at), end_at: toLocalInput(existing.end_at), sponsored_label: existing.sponsored_label }
      : { advertiser_id: '', name: '', objective: 'awareness', budget: '', start_at: '', end_at: '', sponsored_label: 'Bersponsor' },
  );
  const action = useAction();
  const set = <K extends keyof AdCampaignCreate>(k: K, v: AdCampaignCreate[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <ModalCard open onClose={onClose} title={existing ? 'Ubah Kampanye Iklan' : 'Kampanye Iklan Baru'} maxWidthClass="max-w-xl">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const body = { ...form, budget: parseRupiahInput(String(form.budget)), start_at: fromLocalInput(form.start_at), end_at: fromLocalInput(form.end_at) };
          let savedId = existing?.id ?? '';
          void action.run(
            async () => {
              if (existing) {
                const { advertiser_id: _advertiser, ...update } = body;
                await updateAdCampaign(existing.id, update);
              } else {
                savedId = (await createAdCampaign(body)).campaign.id;
              }
            },
            'Kampanye iklan disimpan.',
            () => onSaved(savedId),
          );
        }}
      >
        {!existing && (
          <Field label="Pengiklan" htmlFor="ad-advertiser">
            <select id="ad-advertiser" required value={form.advertiser_id} onChange={(e) => set('advertiser_id', e.target.value)} className={inputClass}>
              <option value="">Pilih pengiklan</option>
              {(advertisers.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                  {a.verification_status !== 'verified' ? ' (belum terverifikasi)' : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Nama kampanye" htmlFor="ad-name">
          <input id="ad-name" required minLength={3} maxLength={160} value={form.name} onChange={(e) => set('name', e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Field label="Tujuan" htmlFor="ad-objective">
            <select id="ad-objective" value={form.objective} onChange={(e) => set('objective', e.target.value as AdCampaignCreate['objective'])} className={inputClass}>
              {Object.entries(AD_OBJECTIVE).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Anggaran (Rp)" htmlFor="ad-budget">
            <input id="ad-budget" required inputMode="decimal" value={String(form.budget)} onChange={(e) => set('budget', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Mulai tayang" htmlFor="ad-start">
            <input id="ad-start" type="datetime-local" required value={form.start_at} onChange={(e) => set('start_at', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Selesai tayang" htmlFor="ad-end">
            <input id="ad-end" type="datetime-local" required min={form.start_at} value={form.end_at} onChange={(e) => set('end_at', e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Label sponsor yang tampil" htmlFor="ad-label">
          <input id="ad-label" required minLength={3} maxLength={40} value={form.sponsored_label ?? ''} onChange={(e) => set('sponsored_label', e.target.value)} className={inputClass} />
        </Field>
        {advertisers.error ? <ApiErrorPanel error={advertisers.error} onRetry={advertisers.reload} /> : null}
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan</button>
      </form>
    </ModalCard>
  );
}

function CampaignDialog({
  adId,
  canManage,
  canReview,
  canPublish,
  onEdit,
  onClose,
  onChanged,
}: {
  adId: string;
  canManage: boolean;
  canReview: boolean;
  canPublish: boolean;
  onEdit: (c: AdCampaignView) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useResource((signal) => getAdCampaign(adId, signal), [adId]);
  const placements = useResource((signal) => listPlacements(signal), []);
  const regions = useResource((signal) => listPublishedRegions(signal), []);
  const [creative, setCreative] = useState<CreativeInput>({ headline: '', body: null, call_to_action: null, landing_url: 'https://' });
  const [link, setLink] = useState({ placement_id: '', region_id: '' });
  const [review, setReview] = useState<ReviewDecision>({ decision: 'approved', note: null });
  const [panel, setPanel] = useState<'none' | 'creative' | 'placement' | 'review'>('none');
  const action = useAction();
  const refresh = () => {
    setPanel('none');
    detail.reload();
    onChanged();
  };

  const campaign = detail.data?.campaign;
  const editable = campaign && ['draft', 'changes_required'].includes(campaign.status);

  return (
    <ModalCard open onClose={onClose} title={campaign?.name ?? 'Detail Kampanye Iklan'} subtitle={campaign ? `${campaign.advertiser_name} • ${AD_STATUS[campaign.status].label}` : undefined} maxWidthClass="max-w-3xl">
      {detail.error ? (
        <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
      ) : !detail.data || !campaign ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ['Anggaran', formatRupiah(campaign.budget, campaign.currency)],
              ['Tayangan', String(campaign.metrics.impressions)],
              ['Klik', String(campaign.metrics.clicks)],
              ['CTR', `${campaign.metrics.ctr_percent}%`],
            ].map(([label, value]) => (
              <div key={label} className="p-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <p className="text-[10px] text-[#5B6474] dark:text-slate-400">{label}</p>
                <p className="font-extrabold tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-[#5B6474] dark:text-slate-300">
            {AD_OBJECTIVE[campaign.objective]} • {formatDateTime(campaign.start_at)} – {formatDateTime(campaign.end_at)} • label “{campaign.sponsored_label}”
            {!campaign.advertiser_verified ? ' • pengiklan belum terverifikasi' : ''}
          </p>
          {campaign.review_note && <p className="italic">Catatan peninjau: {campaign.review_note}</p>}
          <FormError message={action.error} />

          <div className="flex flex-wrap gap-2">
            {canManage && editable && (
              <>
                <button type="button" onClick={() => onEdit(campaign)} className={secondaryButton}>Ubah</button>
                <button type="button" onClick={() => setPanel('creative')} className={secondaryButton}>Tambah Materi</button>
                <button type="button" onClick={() => setPanel('placement')} className={secondaryButton}>Tambah Slot</button>
                <button type="button" disabled={action.busy} onClick={() => void action.run(() => submitAdCampaign(adId), 'Iklan diajukan untuk ditinjau.', refresh)} className={primaryButton}>
                  Ajukan Tinjauan
                </button>
              </>
            )}
            {canReview && campaign.status === 'in_review' && (
              <button type="button" onClick={() => setPanel('review')} className={primaryButton}>Tinjau</button>
            )}
            {canPublish && (campaign.status === 'approved' || campaign.status === 'paused') && (
              <button type="button" disabled={action.busy} onClick={() => void action.run(() => changeAdCampaignState(adId, 'publish'), 'Iklan ditayangkan.', refresh)} className={successButton}>
                Tayangkan
              </button>
            )}
            {canPublish && campaign.status === 'published' && (
              <button type="button" disabled={action.busy} onClick={() => void action.run(() => changeAdCampaignState(adId, 'pause'), 'Iklan dijeda.', refresh)} className={secondaryButton}>
                Jeda
              </button>
            )}
            {canPublish && (campaign.status === 'published' || campaign.status === 'paused') && (
              <button type="button" disabled={action.busy} onClick={() => void action.run(() => changeAdCampaignState(adId, 'complete'), 'Kampanye iklan diselesaikan.', refresh)} className={dangerButton}>
                Selesaikan
              </button>
            )}
          </div>

          {panel === 'creative' && (
            <form
              className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(
                  () => addAdCreative(adId, { headline: creative.headline.trim(), body: creative.body?.trim() || null, call_to_action: creative.call_to_action?.trim() || null, landing_url: creative.landing_url.trim() }),
                  'Materi iklan ditambahkan.',
                  () => {
                    setCreative({ headline: '', body: null, call_to_action: null, landing_url: 'https://' });
                    refresh();
                  },
                );
              }}
            >
              <Field label="Judul" htmlFor="cr-headline">
                <input id="cr-headline" required minLength={3} maxLength={90} value={creative.headline} onChange={(e) => setCreative({ ...creative, headline: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Teks (opsional)" htmlFor="cr-body">
                <textarea id="cr-body" rows={2} maxLength={280} value={creative.body ?? ''} onChange={(e) => setCreative({ ...creative, body: e.target.value })} className={textareaClass} />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Field label="Tombol ajakan (opsional)" htmlFor="cr-cta">
                  <input id="cr-cta" maxLength={30} value={creative.call_to_action ?? ''} onChange={(e) => setCreative({ ...creative, call_to_action: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Tautan tujuan (https)" htmlFor="cr-url" hint="Hanya domain yang diizinkan administrator.">
                  <input id="cr-url" type="url" required pattern="https://.*" maxLength={500} value={creative.landing_url} onChange={(e) => setCreative({ ...creative, landing_url: e.target.value })} className={inputClass} />
                </Field>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPanel('none')} className={secondaryButton}>Batal</button>
                <button type="submit" disabled={action.busy} className={primaryButton}>Simpan Materi</button>
              </div>
            </form>
          )}

          {panel === 'placement' && (
            <form
              className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(() => linkAdPlacement(adId, { placement_id: link.placement_id, region_id: link.region_id || null }), 'Slot ditambahkan.', refresh);
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Field label="Slot" htmlFor="pl-slot">
                  <select id="pl-slot" required value={link.placement_id} onChange={(e) => setLink({ ...link, placement_id: e.target.value })} className={inputClass}>
                    <option value="">Pilih slot</option>
                    {(placements.data ?? [])
                      .filter((p) => p.status === 'available')
                      .map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({PAGE_CONTEXT[p.page_context]})</option>
                      ))}
                  </select>
                </Field>
                <Field label="Wilayah (opsional)" htmlFor="pl-region">
                  <select id="pl-region" value={link.region_id} onChange={(e) => setLink({ ...link, region_id: e.target.value })} className={inputClass}>
                    <option value="">Semua wilayah</option>
                    {(regions.data ?? []).map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPanel('none')} className={secondaryButton}>Batal</button>
                <button type="submit" disabled={action.busy} className={primaryButton}>Tambah</button>
              </div>
            </form>
          )}

          {panel === 'review' && (
            <form
              className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(() => reviewAdCampaign(adId, { decision: review.decision, note: review.note?.trim() || null }), 'Hasil tinjauan disimpan.', refresh);
              }}
            >
              <Field label="Keputusan" htmlFor="rv-decision">
                <select id="rv-decision" value={review.decision} onChange={(e) => setReview({ ...review, decision: e.target.value as ReviewDecision['decision'] })} className={inputClass}>
                  <option value="approved">Setujui</option>
                  <option value="changes_required">Perlu perbaikan</option>
                  <option value="rejected">Tolak</option>
                </select>
              </Field>
              <Field label={review.decision === 'approved' ? 'Catatan (opsional)' : 'Alasan'} htmlFor="rv-note">
                <textarea id="rv-note" rows={3} maxLength={1000} required={review.decision !== 'approved'} value={review.note ?? ''} onChange={(e) => setReview({ ...review, note: e.target.value })} className={textareaClass} />
              </Field>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPanel('none')} className={secondaryButton}>Batal</button>
                <button type="submit" disabled={action.busy} className={primaryButton}>Simpan</button>
              </div>
            </form>
          )}

          <section className="space-y-2">
            <h3 className="font-extrabold text-[#102F60] dark:text-white">Materi Iklan</h3>
            {detail.data.creatives.length === 0 ? (
              <p className="text-[#5B6474] dark:text-slate-300">Belum ada materi.</p>
            ) : (
              detail.data.creatives.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-[#102F60] dark:text-white">{c.headline}</p>
                    {c.body && <p>{c.body}</p>}
                    <p className="text-[11px] text-[#1769C2] break-all">{c.landing_url}</p>
                    <p className="text-[10px] text-[#5B6474] dark:text-slate-400">{c.call_to_action ?? ''} • moderasi {c.moderation_state}</p>
                  </div>
                  {canManage && editable && (
                    <button type="button" aria-label="Hapus materi" disabled={action.busy} onClick={() => void action.run(() => deleteAdCreative(c.id), 'Materi dihapus.', refresh)} className="min-w-[40px] min-h-[40px] rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="space-y-2">
            <h3 className="font-extrabold text-[#102F60] dark:text-white">Slot Penayangan</h3>
            {detail.data.placements.length === 0 ? (
              <p className="text-[#5B6474] dark:text-slate-300">Belum ada slot.</p>
            ) : (
              detail.data.placements.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#102F60] dark:text-white">{p.placement_name}</strong> • {p.region_name ?? 'semua wilayah'}
                  </span>
                  {canManage && editable && (
                    <button type="button" aria-label="Lepas slot" disabled={action.busy} onClick={() => void action.run(() => unlinkAdPlacement(p.id), 'Slot dilepas.', refresh)} className="min-w-[40px] min-h-[40px] rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </ModalCard>
  );
}

function AdvertisersTab({ canManage, canReview }: { canManage: boolean; canReview: boolean }) {
  const list = useResource((signal) => listAdvertisers(undefined, signal), []);
  const [editing, setEditing] = useState<{ id: string | null; input: AdvertiserInput } | null>(null);
  const action = useAction();

  const verify = (a: AdvertiserView, decision: 'verified' | 'suspended') =>
    void action.run(() => verifyAdvertiser(a.id, { decision }), decision === 'verified' ? 'Pengiklan diverifikasi.' : 'Pengiklan ditangguhkan.', list.reload);

  return (
    <>
      {canManage && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setEditing({ id: null, input: { name: '', billing_email: '', billing_phone: null } })} className={primaryButton}>
            <Plus className="w-4 h-4" /> Pengiklan Baru
          </button>
        </div>
      )}
      {!editing && <FormError message={action.error} />}
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Belum ada pengiklan." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {list.data.map((a) => (
            <div key={a.id} className={`${cardClass} space-y-1.5 text-xs`}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[#102F60] dark:text-white">{a.name}</strong>
                <Badge tone={ADVERTISER_STATUS[a.verification_status].tone}>{ADVERTISER_STATUS[a.verification_status].label}</Badge>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">
                {a.billing_email}
                {a.billing_phone ? ` • ${a.billing_phone}` : ''} • {a.campaign_count} kampanye
              </p>
              <div className="flex flex-wrap gap-2">
                {canManage && (
                  <button type="button" onClick={() => setEditing({ id: a.id, input: { name: a.name, billing_email: a.billing_email, billing_phone: a.billing_phone } })} className={secondaryButton}>
                    Ubah
                  </button>
                )}
                {canReview && a.verification_status !== 'verified' && (
                  <button type="button" disabled={action.busy} onClick={() => verify(a, 'verified')} className={successButton}>Verifikasi</button>
                )}
                {canReview && a.verification_status === 'verified' && (
                  <button type="button" disabled={action.busy} onClick={() => verify(a, 'suspended')} className={dangerButton}>Tangguhkan</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <ModalCard open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? 'Ubah Pengiklan' : 'Pengiklan Baru'}>
        {editing && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const body = { name: editing.input.name.trim(), billing_email: editing.input.billing_email.trim(), billing_phone: editing.input.billing_phone?.trim() || null };
              void action.run(() => (editing.id ? updateAdvertiser(editing.id, body) : createAdvertiser(body)), 'Pengiklan disimpan.', () => {
                setEditing(null);
                list.reload();
              });
            }}
          >
            <Field label="Nama" htmlFor="adv-name">
              <input id="adv-name" required minLength={2} maxLength={200} value={editing.input.name} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, name: e.target.value } })} className={inputClass} />
            </Field>
            <Field label="Email penagihan" htmlFor="adv-email">
              <input id="adv-email" type="email" required value={editing.input.billing_email} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, billing_email: e.target.value } })} className={inputClass} />
            </Field>
            <Field label="Telepon penagihan (opsional, angka saja)" htmlFor="adv-phone">
              <input id="adv-phone" inputMode="numeric" pattern="[0-9]{8,15}" value={editing.input.billing_phone ?? ''} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, billing_phone: e.target.value.replace(/\D/g, '') } })} className={inputClass} />
            </Field>
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan</button>
          </form>
        )}
      </ModalCard>
    </>
  );
}

const emptyPlacement: PlacementCreate = { key: '', name: '', page_context: 'public_home', format: 'banner', width: null, height: null, policy: null };

function PlacementsTab({ canManage }: { canManage: boolean }) {
  const list = useResource((signal) => listPlacements(signal), []);
  const [editing, setEditing] = useState<{ existing: PlacementView | null; input: PlacementCreate; status: 'available' | 'disabled' } | null>(null);
  const action = useAction();
  const num = (v: string) => (v ? Number(v) : null);

  return (
    <>
      {canManage && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setEditing({ existing: null, input: emptyPlacement, status: 'available' })} className={primaryButton}>
            <Plus className="w-4 h-4" /> Slot Baru
          </button>
        </div>
      )}
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Belum ada slot iklan." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {list.data.map((p) => (
            <div key={p.id} className={`${cardClass} space-y-1.5 text-xs`}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[#102F60] dark:text-white">{p.name}</strong>
                <Badge tone={p.status === 'available' ? 'green' : 'slate'}>{p.status === 'available' ? 'Tersedia' : 'Nonaktif'}</Badge>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">
                <span className="font-mono">{p.key}</span> • {PAGE_CONTEXT[p.page_context]} • {PLACEMENT_FORMAT[p.format]}
                {p.width && p.height ? ` • ${p.width}×${p.height}` : ''}
              </p>
              {p.policy && <p>{p.policy}</p>}
              {canManage && (
                <button
                  type="button"
                  onClick={() => setEditing({ existing: p, status: p.status, input: { key: p.key, name: p.name, page_context: p.page_context, format: p.format, width: p.width, height: p.height, policy: p.policy } })}
                  className={secondaryButton}
                >
                  Ubah
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <ModalCard open={editing !== null} onClose={() => setEditing(null)} title={editing?.existing ? 'Ubah Slot Iklan' : 'Slot Iklan Baru'}>
        {editing && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const input = { ...editing.input, policy: editing.input.policy?.trim() || null };
              void action.run(
                () => {
                  if (!editing.existing) return createPlacement(input);
                  const { key: _key, ...update } = input;
                  return updatePlacement(editing.existing.id, { ...update, status: editing.status });
                },
                'Slot disimpan.',
                () => {
                  setEditing(null);
                  list.reload();
                },
              );
            }}
          >
            {!editing.existing && (
              <Field label="Kunci slot" htmlFor="pl-key" hint="Huruf kecil, angka, titik dan garis bawah; dipakai di kode halaman.">
                <input id="pl-key" required pattern="[a-z][a-z0-9_.]{2,63}" value={editing.input.key} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, key: e.target.value } })} className={inputClass} />
              </Field>
            )}
            <Field label="Nama" htmlFor="pl-name">
              <input id="pl-name" required minLength={3} maxLength={120} value={editing.input.name} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, name: e.target.value } })} className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Halaman" htmlFor="pl-context">
                <select id="pl-context" value={editing.input.page_context} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, page_context: e.target.value as PlacementCreate['page_context'] } })} className={inputClass}>
                  {Object.entries(PAGE_CONTEXT).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Format" htmlFor="pl-format">
                <select id="pl-format" value={editing.input.format} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, format: e.target.value as PlacementCreate['format'] } })} className={inputClass}>
                  {Object.entries(PLACEMENT_FORMAT).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Lebar (px, opsional)" htmlFor="pl-width">
                <input id="pl-width" type="number" min={50} max={4000} value={editing.input.width ?? ''} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, width: num(e.target.value) } })} className={inputClass} />
              </Field>
              <Field label="Tinggi (px, opsional)" htmlFor="pl-height">
                <input id="pl-height" type="number" min={50} max={4000} value={editing.input.height ?? ''} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, height: num(e.target.value) } })} className={inputClass} />
              </Field>
            </div>
            <Field label="Kebijakan konten (opsional)" htmlFor="pl-policy">
              <textarea id="pl-policy" rows={2} maxLength={1000} value={editing.input.policy ?? ''} onChange={(e) => setEditing({ ...editing, input: { ...editing.input, policy: e.target.value } })} className={textareaClass} />
            </Field>
            {editing.existing && (
              <Field label="Status" htmlFor="pl-status">
                <select id="pl-status" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'available' | 'disabled' })} className={inputClass}>
                  <option value="available">Tersedia</option>
                  <option value="disabled">Nonaktif</option>
                </select>
              </Field>
            )}
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan</button>
          </form>
        )}
      </ModalCard>
    </>
  );
}
