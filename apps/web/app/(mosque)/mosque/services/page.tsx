'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { campaignBadgeStatus, campaignStatusLabel, formatDate } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import { createTicket, listMosqueCampaigns, type MosqueCampaignView, type MosqueProfile } from '@sejuta/api-client';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { AlertTriangle, Check, Wifi, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const AFTER_TARGET = ['target_reached', 'isp_validation', 'customer_confirmation', 'installation', 'activation_pending', 'active', 'renewal_review', 'renewed', 'expired'];
const AFTER_ISP = ['customer_confirmation', 'installation', 'activation_pending', 'active', 'renewal_review', 'renewed', 'expired'];
const AFTER_INSTALL = ['activation_pending', 'active', 'renewal_review', 'renewed', 'expired'];
const ACTIVE = ['active', 'renewal_review', 'renewed'];

function stages(c: MosqueCampaignView, mosqueVerified: boolean) {
  return [
    { label: 'Masjid terverifikasi', note: mosqueVerified ? 'Profil masjid disetujui platform' : 'Ajukan verifikasi dari menu Profil', done: mosqueVerified },
    { label: 'Kampanye disetujui dan terbit', note: c.published_at ? `Terbit ${formatDate(c.published_at)}` : 'Menunggu tinjauan platform', done: c.published_at !== null },
    {
      label: 'Target minat warga tercapai',
      note: `${c.valid_interest_count}/${c.target_interest_count} minat valid${c.target_reached_at ? ` • tercapai ${formatDate(c.target_reached_at)}` : ''}`,
      done: AFTER_TARGET.includes(c.status),
    },
    { label: 'Validasi cakupan dan penugasan ISP mitra', note: 'Dilakukan platform bersama ISP mitra', done: AFTER_ISP.includes(c.status) },
    { label: 'Instalasi perangkat di masjid', note: 'Dijadwalkan ISP mitra setelah konfirmasi warga', done: AFTER_INSTALL.includes(c.status) },
    { label: 'WiFi masjid aktif', note: campaignStatusLabel(c.status), done: ACTIVE.includes(c.status) },
  ];
}

function ServicesBody({ mosque }: { mosque: MosqueProfile }) {
  const { showToast } = useApp();
  const campaigns = useResource((signal) => listMosqueCampaigns(mosque.id, signal), [mosque.id]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const items = (campaigns.data ?? []).filter((c) => c.published_at !== null);
  const campaign = items.find((c) => c.id === selectedId) ?? items[0] ?? null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 5 || message.trim().length < 10) {
      setFormError('Isi judul minimal 5 karakter dan uraian minimal 10 karakter.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const detail = await createTicket({
        subject: subject.trim(),
        category: 'service',
        message: message.trim(),
        organization_id: mosque.organization_id,
        related_campaign_id: campaign?.id ?? null,
      });
      showToast(`Laporan terkirim dengan nomor ${detail.ticket.ticket_number}.`);
      setSubject('');
      setMessage('');
      setReportOpen(false);
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Laporan gagal dikirim.'));
    } finally {
      setBusy(false);
    }
  };

  if (campaigns.error) return <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />;
  if (!campaigns.data) return <LoadingPanel label="Memuat status layanan..." />;

  return (
    <div className="max-w-2xl space-y-4">
      {!campaign ? (
        <EmptyPanel title="Belum ada kampanye yang terbit untuk masjid ini.">
          <Link href="/mosque/campaigns" className="inline-block text-xs font-bold text-[#1769C2] hover:underline">
            Buka Kampanye WiFi →
          </Link>
        </EmptyPanel>
      ) : (
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                <Wifi className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-[#102F60] dark:text-white truncate">{campaign.title}</h1>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">WiFi {mosque.name}</p>
              </div>
            </div>
            <CampaignStatusBadge status={campaignBadgeStatus(campaign.status)} />
          </div>

          {items.length > 1 && (
            <select
              aria-label="Pilih kampanye"
              value={campaign.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
            >
              {items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          )}

          <ol className="space-y-4 pt-1">
            {stages(campaign, mosque.verification_status === 'verified').map((st) => (
              <li key={st.label} className="flex items-start gap-3">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    st.done ? 'bg-[#15803D] text-white' : 'bg-slate-200 dark:bg-slate-700 text-[#5B6474]'
                  }`}
                >
                  {st.done ? <Check className="w-3.5 h-3.5" /> : <span className="w-2 h-2 rounded-full bg-current" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white">{st.label}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300">{st.note}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Ada kendala pada layanan atau proses kampanye? Kirim laporan ke tim bantuan platform.</span>
        </div>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold shrink-0"
        >
          Laporkan Kendala
        </button>
      </section>

      {reportOpen && (
        <div role="dialog" aria-modal="true" aria-label="Laporkan kendala" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={submit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Laporkan Kendala Layanan</h2>
              <button type="button" onClick={() => setReportOpen(false)} aria-label="Tutup" className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="report-subject" className="block text-xs font-bold mb-1">
                Judul *
              </label>
              <input
                id="report-subject"
                required
                minLength={5}
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="report-message" className="block text-xs font-bold mb-1">
                Uraian Kendala *
              </label>
              <textarea
                id="report-message"
                required
                minLength={10}
                maxLength={4000}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>
            {formError && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                {formError}
              </p>
            )}
            <button type="submit" disabled={busy} className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold disabled:opacity-60">
              {busy ? 'Mengirim...' : 'Kirim Laporan'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function MosqueServicesPage() {
  return (
    <MosqueShell title="Status Layanan WiFi" showBack>
      <WithMosque>{(mosque) => <ServicesBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
