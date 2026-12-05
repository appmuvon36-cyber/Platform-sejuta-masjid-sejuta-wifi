'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import { CampaignStatusBadge } from '@/packages/ui/StatusBadge';
import { MapPin, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

type TabKey = 'SEMUA' | 'AKTIF' | 'PROSES' | 'SELESAI';

export default function CampaignListPage() {
  const { campaigns, mosques } = useApp();
  const [tab, setTab] = useState<TabKey>('SEMUA');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const aktif = campaigns.filter((c) => ['COLLECTING', 'PUBLISHED', 'APPROVED', 'ACTIVE'].includes(c.status)).length;
    const proses = campaigns.filter((c) =>
      ['DRAFT', 'UNDER_REVIEW', 'TARGET_REACHED', 'ISP_VALIDATION', 'CUSTOMER_CONFIRMATION', 'INSTALLATION', 'ACTIVATION_PENDING'].includes(
        c.status
      )
    ).length;
    const selesai = campaigns.filter((c) => ['EXPIRED', 'RENEWED', 'CANCELLED'].includes(c.status) || c.validInterestsCount >= c.targetValidInterests).length;
    return { all: campaigns.length, aktif, proses, selesai };
  }, [campaigns]);

  const filtered = useMemo(() => {
    return campaigns.filter((c) => {
      const mosque = mosques.find((m) => m.id === c.mosqueId);
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (mosque?.name.toLowerCase().includes(q) ?? false) ||
        (mosque?.district.toLowerCase().includes(q) ?? false) ||
        (mosque?.city.toLowerCase().includes(q) ?? false);

      if (!matchQuery) return false;
      if (tab === 'AKTIF') return ['COLLECTING', 'PUBLISHED', 'APPROVED', 'ACTIVE'].includes(c.status);
      if (tab === 'PROSES')
        return [
          'DRAFT',
          'UNDER_REVIEW',
          'TARGET_REACHED',
          'ISP_VALIDATION',
          'CUSTOMER_CONFIRMATION',
          'INSTALLATION',
          'ACTIVATION_PENDING',
        ].includes(c.status);
      if (tab === 'SELESAI')
        return ['EXPIRED', 'RENEWED', 'CANCELLED'].includes(c.status) || c.validInterestsCount >= c.targetValidInterests;
      return true;
    });
  }, [campaigns, mosques, query, tab]);

  return (
    <CampaignShell title="Daftar Kampanye" showBack backHref="/campaign/dashboard">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama masjid, wilayah..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm"
            />
          </div>
          <Link
            href="/campaign/create"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Buat Kampanye
          </Link>
        </div>

        {/* Filter Tabs (Screen 04) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { key: 'SEMUA', label: `Semua (${counts.all})` },
              { key: 'AKTIF', label: `Aktif (${counts.aktif})` },
              { key: 'PROSES', label: `Proses (${counts.proses})` },
              { key: 'SELESAI', label: `Selesai (${counts.selesai})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                tab === item.key
                  ? 'bg-[#102F60] text-white'
                  : 'bg-white dark:bg-[#142646] text-[#5B6474] dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Campaign List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#102F60] dark:text-white">
              Tidak ada kampanye yang sesuai filter.
            </p>
            <Link
              href="/campaign/create"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              Buat Kampanye Baru
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((camp) => {
              const mosque = mosques.find((m) => m.id === camp.mosqueId);
              const pct = Math.min(
                100,
                Math.round((camp.validInterestsCount / Math.max(1, camp.targetValidInterests)) * 100)
              );
              return (
                <Link
                  key={camp.id}
                  href={`/campaign/list/${camp.id}`}
                  className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 hover:border-[#15803D] transition shadow-xs"
                >
                  <div className="flex items-start gap-3.5">
                    <img
                      src={camp.bannerUrl || mosque?.imageUrl || '/images/mosque_al_ikhlas.jpg'}
                      alt={mosque?.name || camp.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white truncate">
                            {mosque?.name || camp.title}
                          </h2>
                          <p className="text-xs text-[#5B6474] dark:text-slate-300 inline-flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-[#1769C2] shrink-0" />
                            <span className="truncate">
                              {mosque ? `${mosque.district}, ${mosque.city}` : 'Wilayah Terdaftar'}
                            </span>
                          </p>
                        </div>
                        <CampaignStatusBadge status={camp.status} />
                      </div>

                      <div className="space-y-1">
                        <div className="h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${pct >= 100 ? 'bg-[#15803D]' : 'bg-[#10B981]'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                          <span className="text-[#172033] dark:text-slate-200">
                            {camp.validInterestsCount} / {camp.targetValidInterests} minat
                          </span>
                          <span className="text-[#15803D] dark:text-emerald-400">{pct}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </CampaignShell>
  );
}
