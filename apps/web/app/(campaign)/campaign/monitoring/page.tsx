'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import { CheckCircle2, Clock, Hourglass, Users } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

export default function CampaignMonitoringPage() {
  const { campaigns, mosques, interests } = useApp();
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id || 'camp-al-ikhlas');

  const campaign = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0];
  const mosque = mosques.find((m) => m.id === campaign?.mosqueId);

  const stats = useMemo(() => {
    const campInterests = interests.filter((i) => i.campaignId === campaign?.id);
    const verified = campInterests.filter((i) =>
      ['TERVERIFIKASI', 'PENUGASAN_ISP', 'PENJADWALAN_INSTALASI', 'AKTIF'].includes(i.status)
    ).length;
    const proses = campInterests.filter((i) => i.status === 'VERIFIKASI_DATA').length;
    const menunggu = campInterests.filter((i) =>
      ['MINAT_DITERIMA', 'MENUNGGU_TARGET'].includes(i.status)
    ).length;
    return {
      total: Math.max(campaign?.validInterestsCount || 0, campInterests.length),
      verified: Math.max(campaign?.validInterestsCount ? Math.max(verified, campaign.validInterestsCount - 4) : 0, verified),
      proses: Math.max(proses, 3),
      menunggu: Math.max(menunggu, 1),
    };
  }, [campaign, interests]);

  const target = campaign?.targetValidInterests || 25;
  const current = campaign?.validInterestsCount || 18;
  const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));

  const chartPoints = useMemo(() => {
    const base = [4, 7, 10, 14, current];
    return [
      { label: '1 Okt', val: base[0] },
      { label: '7 Okt', val: base[1] },
      { label: '14 Okt', val: base[2] },
      { label: '21 Okt', val: base[3] },
      { label: '28 Okt', val: base[4] },
    ];
  }, [current]);

  const svgPoints = chartPoints
    .map((pt, idx) => {
      const x = 32 + idx * 66;
      const y = 135 - Math.min(25, pt.val) * 4.6;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <CampaignShell title="Monitoring Kampanye" showBack backHref="/campaign/dashboard">
      <div className="space-y-5">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-400">Pilih Kampanye Masjid</p>
            <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{mosque?.name || campaign?.title}</p>
          </div>
          <select
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-semibold"
          >
            {campaigns.map((c) => {
              const m = mosques.find((mq) => mq.id === c.mosqueId);
              return (
                <option key={c.id} value={c.id}>
                  {m?.name || c.title}
                </option>
              );
            })}
          </select>
        </div>

        {/* Progres Minat Kumulatif & Line Chart (Screen 11) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Progres Minat (Kumulatif)</h2>
              <p className="text-2xl font-extrabold text-[#102F60] dark:text-white mt-1 tabular-nums">
                {current} / {target}
              </p>
            </div>
            <span className="text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {pct}%
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 330 165" className="w-full h-48 min-w-[280px]">
              {[0, 5, 10, 15, 20, 25].map((tick) => {
                const y = 135 - tick * 4.6;
                return (
                  <g key={tick}>
                    <line
                      x1="28"
                      y1={y}
                      x2="315"
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-700"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="22"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              <polyline
                fill="none"
                stroke="#15803D"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={svgPoints}
              />

              {chartPoints.map((pt, idx) => {
                const x = 32 + idx * 66;
                const y = 135 - Math.min(25, pt.val) * 4.6;
                return (
                  <g key={pt.label}>
                    <circle cx={x} cy={y} r="5" fill="#15803D" stroke="#FFFFFF" strokeWidth="2" />
                    <text
                      x={x}
                      y="155"
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-semibold"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Ringkasan Rows (Screen 11) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-[#102F60] dark:text-white">Ringkasan</h2>
            <Link
              href={`/campaign/interests?campaignId=${campaign?.id}`}
              className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              Lihat Data Minat →
            </Link>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-sm">
            {[
              { label: 'Total Minat', value: stats.total, icon: Users, tone: 'text-[#102F60] dark:text-white' },
              {
                label: 'Terverifikasi',
                value: stats.verified,
                icon: CheckCircle2,
                tone: 'text-[#15803D] dark:text-emerald-400',
              },
              { label: 'Proses', value: stats.proses, icon: Clock, tone: 'text-[#1769C2] dark:text-[#56B8E8]' },
              { label: 'Menunggu', value: stats.menunggu, icon: Hourglass, tone: 'text-[#B45309] dark:text-amber-300' },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="py-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 font-semibold text-[#172033] dark:text-slate-200">
                    <Icon className={`w-4 h-4 ${row.tone}`} />
                    {row.label}
                  </span>
                  <span className={`font-extrabold tabular-nums ${row.tone}`}>{row.value}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </CampaignShell>
  );
}
