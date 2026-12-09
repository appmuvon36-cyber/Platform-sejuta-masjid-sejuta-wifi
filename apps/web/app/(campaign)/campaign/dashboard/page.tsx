'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { STAGES, progressPct, stageCount, useOperatorCampaigns } from '@/components/campaign/OperatorCampaigns';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { campaignBadgeStatus } from '@/lib/api/labels';
import { useApp } from '@/lib/store/AppContext';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { BarChart3, ClipboardList, PlusCircle, Router, Users } from 'lucide-react';
import Link from 'next/link';

export default function CampaignDashboardPage() {
  const { campaignSession } = useApp();
  const campaigns = useOperatorCampaigns();
  const all = campaigns.data ?? [];
  const queue = all.filter((c) => c.status === 'under_review').slice(0, 5);
  const validTotal = all.reduce((sum, c) => sum + c.valid_interest_count, 0);

  return (
    <CampaignShell>
      <div className="space-y-5">
        <section className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Halo, {campaignSession.adminName}</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            {campaignSession.roleLabel} • {campaignSession.regionScope}
          </p>
        </section>

        {campaigns.error ? (
          <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
        ) : !campaigns.data ? (
          <LoadingPanel />
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {STAGES.map((stage) => (
                <div key={stage.key} className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1">
                  <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">{stageCount(all, stage.statuses)}</p>
                  <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">{stage.label}</p>
                </div>
              ))}
            </section>

            <section className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3">
              <Users className="w-6 h-6 text-[#15803D] shrink-0" />
              <p className="text-xs text-[#102F60] dark:text-slate-200">
                <strong className="text-lg tabular-nums">{validTotal}</strong> minat warga tervalidasi di {all.length} kampanye wilayah Anda.
                Data pribadi warga hanya dikelola tim platform resmi.
              </p>
            </section>
          </>
        )}

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/campaign/list', label: 'Tinjau Kampanye', icon: ClipboardList },
            { href: '/campaign/create', label: 'Buat Kampanye', icon: PlusCircle },
            { href: '/campaign/isp-coordination', label: 'Kandidat ISP', icon: Router },
            { href: '/campaign/reports', label: 'Laporan', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center gap-2 text-center hover:border-[#15803D]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-[#102F60] dark:text-white">{item.label}</span>
              </Link>
            );
          })}
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-[#102F60] dark:text-white">Antrean Tinjauan</h2>
            <Link href="/campaign/list" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
              Lihat Semua →
            </Link>
          </div>
          {campaigns.data && queue.length === 0 ? (
            <EmptyPanel title="Tidak ada kampanye yang menunggu tinjauan" />
          ) : (
            queue.map((c) => (
              <Link
                key={c.id}
                href="/campaign/list"
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{c.title}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                    {c.mosque_name} • {c.region_name ?? 'Wilayah belum ditetapkan'} • {progressPct(c)}% target
                  </p>
                </div>
                <CampaignStatusBadge status={campaignBadgeStatus(c.status)} />
              </Link>
            ))
          )}
        </section>
      </div>
    </CampaignShell>
  );
}
