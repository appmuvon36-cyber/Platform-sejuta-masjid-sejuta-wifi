'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { getProviderCandidates, listAllocationCampaigns, type AdminCampaignView, type ProviderCandidateView } from '@sejuta/api-client';
import { AlertTriangle, RefreshCw, Router, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

const BLOCKER_LABEL: Record<string, string> = {
  CAMPAIGN_NOT_READY: 'Kampanye belum mencapai tahap alokasi ISP',
  VERIFIED_PACKAGE_MISSING: 'Belum ada paket yang diverifikasi platform',
  ACTIVE_CONTRACT_MISSING: 'Kontrak aktif belum tersedia',
  SLA_CONTRACT_REFERENCE_MISSING: 'Referensi SLA belum tersedia dalam kontrak',
  VERIFIED_CAPACITY_EVIDENCE_MISSING: 'Bukti kapasitas terstruktur belum diverifikasi',
  INSTALLATION_CAPACITY_EXHAUSTED: 'Kapasitas instalasi yang tersedia telah habis',
  VERIFIED_SLA_METRICS_MISSING: 'Metrik kinerja SLA terverifikasi belum tersedia',
  CONTRACT_SLA_THRESHOLDS_MISSING: 'Ambang SLA kontrak belum ditetapkan platform',
  SLA_BELOW_CONTRACT: 'Kinerja aktual berada di bawah ambang kontrak',
  CONFLICT_DISCLOSURE_MISSING: 'Disclosure konflik kepentingan belum disampaikan',
  CONFLICT_REVIEW_PENDING: 'Disclosure konflik kepentingan menunggu review',
  CONFLICT_OF_INTEREST_FOUND: 'Konflik kepentingan ditemukan',
  PROVIDER_RECUSED: 'Provider mengundurkan diri dari proses karena konflik',
  CONFLICT_DISCLOSURE_EXPIRED: 'Disclosure konflik kepentingan telah kedaluwarsa',
};

const formatPrice = (value: string, currency: string) => `${Number(value).toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}`;

export default function AdminAllocationsPage() {
  const [campaigns, setCampaigns] = useState<AdminCampaignView[] | null>(null);
  const [campaignId, setCampaignId] = useState('');
  const [candidates, setCandidates] = useState<ProviderCandidateView[] | null>(null);
  const [candidateCampaignId, setCandidateCampaignId] = useState('');
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listAllocationCampaigns(undefined, controller.signal)
      .then((rows) => {
        const eligibleStage = rows.filter((row) =>
          ['target_reached', 'isp_validation'].includes(row.status)
        );
        setCampaigns(eligibleStage);
        setCampaignId((current) => current || eligibleStage[0]?.id || '');
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause : new Error('Kampanye tidak dapat dimuat.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCampaigns(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!campaignId) return;
    const controller = new AbortController();
    getProviderCandidates(campaignId, controller.signal)
      .then((rows) => {
        setCandidates(rows);
        setCandidateCampaignId(campaignId);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause : new Error('Kandidat ISP tidak dapat dimuat.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCandidates(false);
      });
    return () => controller.abort();
  }, [campaignId]);

  const refresh = () => {
    if (!campaignId) return;
    setLoadingCandidates(true);
    setError(null);
    getProviderCandidates(campaignId)
      .then((rows) => {
        setCandidates(rows);
        setCandidateCampaignId(campaignId);
      })
      .catch((cause) => setError(cause instanceof Error ? cause : new Error('Kandidat ISP tidak dapat dimuat.')))
      .finally(() => setLoadingCandidates(false));
  };

  const visibleCandidates = candidateCampaignId === campaignId ? candidates : null;
  const isCandidatesPending = Boolean(campaignId && !visibleCandidates && !error);

  return (
    <AdminShell title="Orkestrasi ISP" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Router className="w-5 h-5 text-[#1769C2]" />
            <div>
              <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Pemilihan Kandidat Provider</h2>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">Sumber kampanye dan ISP berasal dari API dan Supabase.</p>
            </div>
          </div>
          {loadingCampaigns ? <LoadingPanel label="Memuat kampanye..." /> : null}
          {campaigns && campaigns.length === 0 ? (
            <p className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 text-xs text-[#5B6474] dark:text-slate-300">
              Belum ada kampanye pada tahap target tercapai atau validasi ISP.
            </p>
          ) : null}
          {campaigns && campaigns.length > 0 ? (
            <label className="block space-y-1">
              <span className="text-xs font-bold">Pilih Kampanye</span>
              <select value={campaignId} onChange={(event) => { setError(null); setCampaignId(event.target.value); }} className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F8FAFC] dark:bg-[#0F1F3A] text-xs">
                {campaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id}>{campaign.title} — {campaign.mosque_name}</option>
                ))}
              </select>
            </label>
          ) : null}
          {error ? <ApiErrorPanel error={error} onRetry={refresh} /> : null}
        </section>

        {campaignId ? (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Hasil Evaluasi Coverage</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Maksimal 200 kombinasi coverage, paket, dan kontrak yang ditemukan.</p>
              </div>
              <button type="button" onClick={refresh} disabled={loadingCandidates || isCandidatesPending} className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 ${loadingCandidates ? 'animate-spin' : ''}`} /> Perbarui
              </button>
            </div>
            {(loadingCandidates || isCandidatesPending) && !visibleCandidates ? <LoadingPanel label="Mengevaluasi provider..." /> : null}
            {visibleCandidates && visibleCandidates.length === 0 ? (
              <p className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 text-xs text-[#5B6474] dark:text-slate-300">
                Tidak ditemukan ISP aktif dengan coverage terverifikasi pada area kampanye ini.
              </p>
            ) : null}
            <div className="space-y-3">
              {visibleCandidates?.map((candidate) => (
                <article key={`${candidate.partner_id}:${candidate.package_id ?? candidate.coverage_zone_id}`} className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">{candidate.organization_name}</h3>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{candidate.partner_code} · Coverage: {candidate.coverage_source}</p>
                    </div>
                    <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> Belum dapat dipilih</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F1F3A] p-2">
                      <p className="text-[10px] text-[#5B6474] dark:text-slate-400">Paket</p>
                      <p className="font-bold">{candidate.package_name ?? 'Belum tersedia'}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F1F3A] p-2">
                      <p className="text-[10px] text-[#5B6474] dark:text-slate-400">Harga bulanan</p>
                      <p className="font-bold">{candidate.monthly_price !== null ? formatPrice(candidate.monthly_price, candidate.currency ?? 'IDR') : 'Belum tersedia'}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F1F3A] p-2">
                      <p className="text-[10px] text-[#5B6474] dark:text-slate-400">Kapasitas tersedia</p>
                      <p className="font-bold">{candidate.max_concurrent_installations !== null ? Math.max(0, candidate.max_concurrent_installations - candidate.active_installation_jobs) : 'Belum tersedia'}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F1F3A] p-2">
                      <p className="text-[10px] text-[#5B6474] dark:text-slate-400">SLA uptime</p>
                      <p className="font-bold">{candidate.uptime_percentage !== null ? `${candidate.uptime_percentage}%` : 'Belum tersedia'}</p>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F1F3A] p-2">
                      <p className="text-[10px] text-[#5B6474] dark:text-slate-400">COI disclosure</p>
                      <p className="font-bold">{candidate.conflict_disclosure_status ?? 'Belum ada'}</p>
                    </div>
                  </div>
                  {candidate.capacity_notes ? <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Catatan kapasitas ISP: {candidate.capacity_notes}</p> : null}
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 p-3 space-y-1.5">
                    <p className="text-xs font-extrabold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Penghambat kelayakan</p>
                    {candidate.blockers.map((blocker) => (
                      <p key={blocker} className="text-[11px] text-amber-800 dark:text-amber-200">• {BLOCKER_LABEL[blocker] ?? blocker}</p>
                    ))}
                  </div>
                </article>
              ))}
            </div>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
              Sistem tidak membuat ranking atau penugasan otomatis dari kapasitas teks bebas, referensi SLA tanpa metrik, atau pemeriksaan konflik kepentingan yang belum tersedia. Keputusan tetap dikunci sampai bukti terstruktur diverifikasi platform.
            </p>
          </section>
        ) : null}
      </div>
    </AdminShell>
  );
}
