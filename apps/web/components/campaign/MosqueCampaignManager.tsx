'use client';

import { CampaignPublicCard } from '@/components/campaign/CampaignPublicCard';
import { MosquePhotoManager } from '@/components/campaign/MosquePhotoManager';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { areaLabel, campaignBadgeStatus, campaignStatusLabel, formatDate, toLocalInput } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  cancelCampaign,
  createCampaign,
  getCampaign,
  listMosqueCampaigns,
  listMosqueGallery,
  submitCampaignReview,
  updateCampaign,
  type CampaignDetailView,
  type MosqueProfile,
} from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { AlertCircle, ChevronRight, Copy, Globe2, Plus, Send, X, XCircle } from 'lucide-react';
import { useState } from 'react';

const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm';

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

/** Households anywhere in Indonesia may support any campaign (owner decision 2026-12-09). */
function NationwideSupportNote() {
  return (
    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
      <Globe2 className="w-4 h-4 shrink-0 mt-0.5" />
      <span>Dukungan terbuka untuk warga di seluruh Indonesia. Siapa pun dapat mengisi formulir minat untuk membantu masjid ini mendapatkan Free WiFi.</span>
    </div>
  );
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
  const photos = useResource((signal) => listMosqueGallery(mosque.id, signal), [mosque.id]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Version after a save whose filing failed, so a retry does not conflict with itself.
  const [version, setVersion] = useState(campaign?.version ?? 0);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const collectionDeadline = deadline ? new Date(deadline).toISOString() : null;
    setBusy(true);
    try {
      let saved: CampaignDetailView;
      if (campaign) {
        // A draft or a campaign sent back for changes: save, then file it again.
        const updated = await updateCampaign(campaign.id, {
          version,
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim() || null,
          collection_deadline: collectionDeadline,
        });
        setVersion(updated.version);
        saved = await submitCampaignReview(campaign.id);
      } else {
        // One action: the server creates the campaign and sends it for approval.
        saved = await createCampaign(mosque.id, {
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim() || null,
          collection_deadline: collectionDeadline,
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
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">{campaign ? 'Perbaiki & Ajukan Kampanye' : 'Ajukan Kampanye Free WiFi'}</h2>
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
            Ringkasan * <span className="font-normal text-[#5B6474] dark:text-slate-400">(tampil di kartu kampanye)</span>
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
            Deskripsi <span className="font-normal text-[#5B6474] dark:text-slate-400">(tampil di halaman kampanye)</span>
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
            Batas Pengumpulan Minat <span className="font-normal text-[#5B6474] dark:text-slate-400">(opsional)</span>
          </label>
          <input
            id="campaign-deadline"
            type="datetime-local"
            min={toLocalInput(new Date().toISOString())}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-[11px] text-[#5B6474] dark:text-slate-400">
            Kosongkan bila tidak ada batas. Setelah batas ini lewat, warga tidak bisa lagi mendaftar minat.
          </p>
        </div>
        <MosquePhotoManager mosque={mosque} photos={photos} canManage={mosque.can_manage} />
        <NationwideSupportNote />
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#102F60] dark:text-white">Pratinjau Tampilan Publik</p>
          <CampaignPublicCard
            coverUrl={photos.data?.find((p) => p.status !== 'hidden')?.image_url ?? null}
            mosqueName={mosque.name}
            areaText={areaLabel(mosque.address?.area, 'city')}
            title={title.trim() || 'Judul kampanye'}
            summary={summary.trim() || 'Ringkasan kampanye tampil di sini.'}
            status="published"
            validCount={campaign?.valid_interest_count ?? 0}
            target={campaign?.target_interest_count ?? 20}
            deadline={deadline ? new Date(deadline).toISOString() : null}
          />
          <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
            Setelah diajukan, Team Official Sejuta Masjid Sejuta Wifi cukup menyetujui kampanye dan kampanye langsung terbit di halaman publik.
          </p>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" />
          {busy ? 'Mengirim...' : campaign ? 'Simpan & Ajukan Ulang' : 'Ajukan Kampanye'}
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
  const photos = useResource((signal) => listMosqueGallery(mosque.id, signal), [mosque.id]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const campaign = detail.data;

  const cancel = async () => {
    if (!campaign) return;
    setError(null);
    setBusy(true);
    try {
      await cancelCampaign(campaign.id);
      showToast('Kampanye dibatalkan.');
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
    const text = `Assalamu'alaikum sahabat ${mosque.name}!\n\nMari berpartisipasi dalam gotong royong Sejuta Masjid, Sejuta WiFi. Isi formulir minat berlangganan internet rumah (tanpa transaksi di web) untuk membantu masjid mendapatkan fasilitas Free WiFi.\n\nCapaian saat ini: ${campaign.valid_interest_count}/${campaign.target_interest_count} minat rumah tangga valid.\n\n${link}`;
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
            <NationwideSupportNote />
            <MosquePhotoManager mosque={mosque} photos={photos} canManage={mosque.can_manage} />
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
                    className="min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    {campaign.status === 'changes_required' ? 'Perbaiki & Ajukan Ulang' : 'Ajukan Kampanye'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void cancel()}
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
            showToast('Kampanye diajukan. Team Official Sejuta Masjid Sejuta Wifi akan menyetujui dan menerbitkannya.');
            detail.reload();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

/**
 * Campaign list and one-action filing for one mosque (ADR 0012). Used by the
 * mosque portal (pengurus) and by campaign operators, who manage campaigns
 * for any mosque (`campaign.create`).
 */
export function MosqueCampaignManager({ mosque: profile, canManage }: { mosque: MosqueProfile; canManage: boolean }) {
  const mosque: MosqueProfile = { ...profile, can_manage: canManage };
  const { showToast } = useApp();
  const campaigns = useResource((signal) => listMosqueCampaigns(mosque.id, signal), [mosque.id]);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const pending = mosque.verification_status === 'submitted' || mosque.verification_status === 'under_review';
  const blocked = mosque.verification_status === 'rejected' || mosque.verification_status === 'suspended';

  return (
    <div className="space-y-4 max-w-3xl">
      {pending && (
        <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 p-3.5 text-xs text-[#102F60] dark:text-sky-200">
          Kampanye dapat langsung diajukan. Team Official Sejuta Masjid Sejuta Wifi memverifikasi masjid sekaligus saat menyetujui kampanye.
        </div>
      )}
      {blocked && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          Kampanye belum dapat diajukan karena masjid sedang ditolak atau ditangguhkan. Perbaiki data masjid di Profil Masjid terlebih dahulu.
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

      {mosque.can_manage && !blocked && (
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
            showToast('Kampanye diajukan. Team Official Sejuta Masjid Sejuta Wifi akan menyetujui dan menerbitkannya.');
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
