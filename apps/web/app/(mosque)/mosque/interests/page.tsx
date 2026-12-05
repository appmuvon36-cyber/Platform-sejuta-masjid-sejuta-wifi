'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { campaignBadgeStatus, formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { listMosqueCampaigns, type MosqueProfile } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { ShieldCheck } from 'lucide-react';

function InterestsBody({ mosque }: { mosque: MosqueProfile }) {
  const campaigns = useResource((signal) => listMosqueCampaigns(mosque.id, signal), [mosque.id]);
  const items = (campaigns.data ?? []).filter((c) => c.published_at !== null);
  const totalValid = items.reduce((sum, c) => sum + c.valid_interest_count, 0);

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-xs text-[#172033] dark:text-slate-200">
        <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
        <div>
          <strong>Proteksi Data Pribadi Warga:</strong> Nama, nomor telepon, alamat, dan titik rumah pendaftar disimpan terenkripsi dan tidak ditampilkan di portal pengurus masjid. Pengurus memantau jumlah minat valid secara agregat per kampanye.
        </div>
      </div>

      {campaigns.error ? (
        <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
      ) : campaigns.loading ? (
        <LoadingPanel label="Memuat capaian minat..." />
      ) : items.length === 0 ? (
        <EmptyPanel title="Belum ada kampanye yang diterbitkan, sehingga belum ada minat warga." />
      ) : (
        <>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 shadow-xs">
            <p className="text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">{totalValid.toLocaleString('id-ID')}</p>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Total minat rumah tangga valid di semua kampanye</p>
          </div>
          <div className="space-y-2.5">
            {items.map((c) => (
              <div key={c.id} className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102F60] dark:text-white">{c.title}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                      Terbit {formatDate(c.published_at)}
                      {c.target_reached_at ? ` • Target tercapai ${formatDate(c.target_reached_at)}` : ''}
                    </p>
                  </div>
                  <CampaignStatusBadge status={campaignBadgeStatus(c.status)} />
                </div>
                <CampaignProgress validCount={c.valid_interest_count} target={c.target_interest_count} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function MosqueInterestsPage() {
  return (
    <MosqueShell title="Data Minat" showBack>
      <WithMosque>{(mosque) => <InterestsBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
