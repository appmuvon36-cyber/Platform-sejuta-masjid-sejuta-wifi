'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { progressPct, useOperatorCampaigns } from '@/components/campaign/OperatorCampaigns';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { inputClass } from '@/components/portal/Controls';
import { campaignBadgeStatus } from '@/lib/api/labels';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';

export default function CampaignInterestsPage() {
  const campaigns = useOperatorCampaigns();
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const rows = (campaigns.data ?? [])
    .filter((c) => c.status !== 'draft')
    .filter((c) => !term || c.title.toLowerCase().includes(term) || c.mosque_name.toLowerCase().includes(term));

  return (
    <CampaignShell title="Minat Warga (Agregat)" showBack backHref="/campaign/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-2.5 text-xs text-[#102F60] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p>
            Portal kampanye hanya menampilkan jumlah minat tervalidasi per kampanye. Nama, nomor, dan alamat warga dikelola
            dan dihubungi oleh tim platform resmi di Master Data Minat Warga.
          </p>
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari kampanye atau masjid" aria-label="Cari kampanye" className={inputClass} />
        {campaigns.error ? (
          <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
        ) : !campaigns.data ? (
          <LoadingPanel />
        ) : rows.length === 0 ? (
          <EmptyPanel title="Tidak ada kampanye yang cocok" />
        ) : (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-[#5B6474] dark:text-slate-400">
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <th className="p-3">Kampanye</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Minat Valid</th>
                  <th className="p-3 text-right">Target</th>
                  <th className="p-3 w-40">Progres</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b last:border-0 border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <td className="p-3">
                      <p className="font-bold text-[#102F60] dark:text-white">{c.title}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{c.mosque_name}</p>
                    </td>
                    <td className="p-3">
                      <CampaignStatusBadge status={campaignBadgeStatus(c.status)} />
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums">{c.valid_interest_count}</td>
                    <td className="p-3 text-right tabular-nums">{c.target_interest_count}</td>
                    <td className="p-3">
                      <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                        <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${progressPct(c)}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </CampaignShell>
  );
}
