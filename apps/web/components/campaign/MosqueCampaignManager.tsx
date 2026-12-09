'use client';

import { AreaCascadeSelect, EMPTY_AREA, type AreaSelection } from '@/components/forms/AreaCascadeSelect';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { areaLabel, campaignBadgeStatus, campaignStatusLabel, formatDate } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  cancelCampaign,
  createCampaign,
  getCampaign,
  listMosqueCampaigns,
  replaceEligibilityAreas,
  submitCampaignReview,
  updateCampaign,
  type AreaCodes,
  type AreaView,
  type CampaignDetailView,
  type MosqueProfile,
} from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { AlertCircle, ChevronRight, Copy, Plus, Send, Trash2, X, XCircle } from 'lucide-react';
import { useState } from 'react';

const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm';

interface ChosenArea {
  codes: AreaCodes;
  label: string;
}

function toCodes(area: AreaSelection): AreaCodes {
  return {
    province_code: area.province_code,
    city_code: area.city_code || null,
    district_code: area.district_code || null,
    village_code: area.village_code || null,
  };
}

function fromView(area: AreaView): ChosenArea {
  return {
    codes: {
      province_code: area.province_code ?? '',
      city_code: area.city_code,
      district_code: area.district_code,
      village_code: area.village_code,
    },
    label: areaLabel(area, 'village'),
  };
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

/** Choose one or more administrative areas whose households may register interest. */
function EligibilityEditor({ value, onChange }: { value: ChosenArea[]; onChange: (next: ChosenArea[]) => void }) {
  const [draft, setDraft] = useState<AreaSelection>(EMPTY_AREA);
  const [draftLabel, setDraftLabel] = useState('');

  const add = () => {
    if (!draft.province_code) return;
    const key = JSON.stringify(toCodes(draft));
    if (value.some((a) => JSON.stringify(a.codes) === key)) return;
    onChange([...value, { codes: toCodes(draft), label: draftLabel }]);
    setDraft(EMPTY_AREA);
    setDraftLabel('');
  };

  return (
    <div className="space-y-2.5">
      <p className="text-xs font-bold text-[#102F60] dark:text-white">Wilayah Warga yang Dapat Mendaftar *</p>
      {value.length > 0 && (
        <ul className="space-y-1.5">
          {value.map((area) => (
            <li
              key={JSON.stringify(area.codes)}
              className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] px-3 py-2 text-xs"
            >
              <span className="min-w-0">{area.label}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((a) => a !== area))}
                aria-label={`Hapus wilayah ${area.label}`}
                className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[#B91C1C] hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#1E3A5F] p-3 space-y-2">
        <AreaCascadeSelect
          value={draft}
          idPrefix="eligibility"
          onChange={(next, names) => {
            setDraft(next);
            setDraftLabel(
              [names.village_code && `Kel. ${names.village_code}`, names.district_code && `Kec. ${names.district_code}`, names.city_code, names.province_code]
                .filter(Boolean)
                .join(', '),
            );
          }}
        />
        <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
          Pilih sampai tingkat yang diinginkan: seluruh kecamatan, satu kelurahan, dan seterusnya.
        </p>
        <button
          type="button"
          onClick={add}
          disabled={!draft.province_code}
          className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white disabled:opacity-50 inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambahkan Wilayah
        </button>
      </div>
    </div>
  );
}

function toLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function CampaignForm({
  mosque,
  campaign,
  onClose,
  onSaved,
}: {
  mosque: MosqueProfile;
  campaign: CampaignDetailView | null;
  onClose: () => void;
  onSaved: (saved: CampaignDetailView) => void;
}) {
  const [title, setTitle] = useState(campaign?.title ?? '');
  const [summary, setSummary] = useState(campaign?.summary ?? '');
  const [description, setDescription] = useState(campaign?.description ?? '');
  const [deadline, setDeadline] = useState(toLocalInput(campaign?.collection_deadline ?? null));
  const [areas, setAreas] = useState<ChosenArea[]>(campaign ? campaign.eligibility_areas.map(fromView) : []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (areas.length === 0) {
      setError('Tambahkan minimal satu wilayah warga yang dapat mendaftar.');
      return;
    }
    const collectionDeadline = deadline ? new Date(deadline).toISOString() : null;
    setBusy(true);
    try {
      let saved: CampaignDetailView;
      if (campaign) {
        saved = await updateCampaign(campaign.id, {
          version: campaign.version,
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim() || null,
          collection_deadline: collectionDeadline,
        });
        const before = JSON.stringify(campaign.eligibility_areas.map((a) => fromView(a).codes));
        const after = JSON.stringify(areas.map((a) => a.codes));
        if (before !== after) saved = await replaceEligibilityAreas(campaign.id, areas.map((a) => a.codes));
      } else {
        saved = await createCampaign(mosque.id, {
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim() || null,
          collection_deadline: collectionDeadline,
          eligibility_areas: areas.map((a) => a.codes),
        });
      }
      onSaved(saved);
    } catch (err) {
      setError(apiErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
      <form
        onSubmit={save}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">{campaign ? 'Ubah Draf Kampanye' : 'Ajukan Kampanye Free WiFi'}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="min-w-[44px] min-h-[44px] flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>
        {error && <ErrorBox message={error} />}
        <div>
          <label htmlFor="campaign-title" className="block text-xs font-bold mb-1">
            Judul Kampanye *
          </label>
          <input id="campaign-title" required minLength={5} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor="campaign-summary" className="block text-xs font-bold mb-1">
            Ringkasan (tampil publik) *
          </label>
          <textarea
            id="campaign-summary"
            required
            minLength={10}
            maxLength={500}
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="campaign-description" className="block text-xs font-bold mb-1">
            Deskripsi
          </label>
          <textarea
            id="campaign-description"
            maxLength={10000}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="campaign-deadline" className="block text-xs font-bold mb-1">
            Batas Pengumpulan Minat
          </label>
          <input id="campaign-deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={INPUT_CLASS} />
        </div>
        <EligibilityEditor value={areas} onChange={setAreas} />
        <button type="submit" disabled={busy} className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold">
          {busy ? 'Menyimpan...' : campaign ? 'Simpan Perubahan' : 'Simpan sebagai Draf'}
        </button>
      </form>
    </div>
  );
}

function CampaignDetail({
  campaignId,
  mosque,
  onChanged,
  onClose,
}: {
  campaignId: string;
  mosque: MosqueProfile;
  onChanged: () => void;
  onClose: () => void;
}) {
  const { showToast } = useApp();
  const detail = useResource((signal) => getCampaign(campaignId, signal), [campaignId]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const campaign = detail.data;

  const act = async (action: 'submit' | 'cancel') => {
    if (!campaign) return;
    setError(null);
    setBusy(true);
    try {
      if (action === 'submit') await submitCampaignReview(campaign.id);
      else await cancelCampaign(campaign.id);
      showToast(action === 'submit' ? 'Kampanye diajukan untuk ditinjau admin.' : 'Kampanye dibatalkan.');
      detail.reload();
      onChanged();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = () => {
    if (!campaign || !navigator.clipboard) return;
    const link = `${window.location.origin}/daftar-minat?campaign=${campaign.id}`;
    const text = `Assalamu'alaikum warga sekitar ${mosque.name}!\n\nMari berpartisipasi dalam gotong royong Sejuta Masjid, Sejuta WiFi. Isi formulir minat berlangganan internet rumah (tanpa transaksi di web) untuk membantu masjid mendapatkan fasilitas Free WiFi.\n\nCapaian saat ini: ${campaign.valid_interest_count}/${campaign.target_interest_count} minat rumah tangga valid.\n\n${link}`;
    void navigator.clipboard.writeText(text);
    showToast('Teks ajakan kampanye disalin untuk dibagikan ke grup jamaah.');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">Detail Kampanye</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="min-w-[44px] min-h-[44px] flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>
        {detail.error ? (
          <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
        ) : !campaign ? (
          <LoadingPanel />
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm font-bold text-[#172033] dark:text-white">{campaign.title}</p>
              <CampaignStatusBadge status={campaignBadgeStatus(campaign.status)} />
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">{campaign.summary}</p>
            {campaign.description && <p className="text-xs text-[#5B6474] dark:text-slate-300 whitespace-pre-line">{campaign.description}</p>}
            <CampaignProgress validCount={campaign.valid_interest_count} target={campaign.target_interest_count} />
            <div className="text-xs space-y-1">
              <p className="font-bold text-[#102F60] dark:text-white">Wilayah warga yang dapat mendaftar</p>
              <ul className="list-disc pl-5 text-[#5B6474] dark:text-slate-300">
                {campaign.eligibility_areas.map((a) => (
                  <li key={JSON.stringify(a)}>{areaLabel(a, 'village')}</li>
                ))}
              </ul>
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold text-[#102F60] dark:text-white">Riwayat Status</p>
              <ul className="space-y-1 text-[#5B6474] dark:text-slate-300">
                {campaign.events.map((event) => (
                  <li key={`${event.to_status}-${event.occurred_at}`}>
                    {formatDate(event.occurred_at)} — {campaignStatusLabel(event.to_status)}
                    {event.reason_code ? ` (${event.reason_code})` : ''}
                  </li>
                ))}
              </ul>
            </div>
            {error && <ErrorBox message={error} />}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {campaign.editable && mosque.can_manage && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white"
                  >
                    Ubah Draf
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act('submit')}
                    className="min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    Ajukan untuk Ditinjau
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act('cancel')}
                    className="min-h-[44px] rounded-xl border border-red-200 dark:border-red-800 text-xs font-bold text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    Batalkan Kampanye
                  </button>
                </>
              )}
              {['published', 'collecting'].includes(campaign.status) && (
                <button
                  type="button"
                  onClick={copyInvite}
                  className="min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  Salin Ajakan untuk Jamaah
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {editing && campaign && (
        <CampaignForm
          mosque={mosque}
          campaign={campaign}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            showToast('Draf kampanye tersimpan.');
            detail.reload();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

/**
 * Campaign list, drafting, editing and submission for one mosque. Used by the
 * mosque portal (pengurus) and by campaign operators, who manage campaigns
 * for verified mosques in their region (`campaign.create`).
 */
export function MosqueCampaignManager({ mosque: profile, canManage }: { mosque: MosqueProfile; canManage: boolean }) {
  const mosque: MosqueProfile = { ...profile, can_manage: canManage };
  const { showToast } = useApp();
  const campaigns = useResource((signal) => listMosqueCampaigns(mosque.id, signal), [mosque.id]);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const verified = mosque.verification_status === 'verified';

  return (
    <div className="space-y-4 max-w-3xl">
      {!verified && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          Draf kampanye dapat disiapkan sekarang, tetapi hanya dapat diajukan setelah masjid terverifikasi dan ditetapkan ke wilayah program oleh admin.
        </div>
      )}

      {campaigns.error ? (
        <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
      ) : campaigns.loading ? (
        <LoadingPanel label="Memuat kampanye..." />
      ) : (campaigns.data ?? []).length === 0 ? (
        <EmptyPanel title="Belum ada kampanye untuk masjid ini." />
      ) : (
        <div className="space-y-2.5">
          {campaigns.data?.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenId(c.id)}
              className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs hover:border-[#1769C2] transition"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white">{c.title}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Dibuat {formatDate(c.created_at)}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <CampaignStatusBadge status={campaignBadgeStatus(c.status)} />
                  <ChevronRight className="w-4 h-4 text-[#5B6474]" />
                </div>
              </div>
              <CampaignProgress validCount={c.valid_interest_count} target={c.target_interest_count} showClarification={false} compact />
            </button>
          ))}
        </div>
      )}

      {mosque.can_manage && (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Ajukan Kampanye Free WiFi Baru
        </button>
      )}

      {creating && (
        <CampaignForm
          mosque={mosque}
          campaign={null}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false);
            showToast('Draf kampanye dibuat.');
            campaigns.reload();
            setOpenId(saved.id);
          }}
        />
      )}
      {openId && (
        <CampaignDetail campaignId={openId} mosque={mosque} onChanged={campaigns.reload} onClose={() => setOpenId(null)} />
      )}
    </div>
  );
}
