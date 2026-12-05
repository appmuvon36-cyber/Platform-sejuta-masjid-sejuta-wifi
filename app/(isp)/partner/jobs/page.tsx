'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import { IspJobStatusBadge } from '@/packages/ui/StatusBadge';
import { ChevronRight, MapPin, Search, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

type TabKey = 'SEMUA' | 'BERJALAN' | 'SELESAI';

export default function IspJobsPage() {
  const { ispJobs, ispSession } = useApp();
  const [tab, setTab] = useState<TabKey>('SEMUA');
  const [query, setQuery] = useState('');

  const myJobs = useMemo(
    () => ispJobs.filter((j) => j.ispId === ispSession.ispId),
    [ispJobs, ispSession.ispId]
  );

  const counts = useMemo(
    () => ({
      all: myJobs.length,
      running: myJobs.filter((j) => j.status === 'BARU' || j.status === 'BERJALAN').length,
      done: myJobs.filter((j) => j.status === 'SELESAI').length,
    }),
    [myJobs]
  );

  const filtered = useMemo(() => {
    return myJobs.filter((j) => {
      if (tab === 'BERJALAN' && j.status === 'SELESAI') return false;
      if (tab === 'SELESAI' && j.status !== 'SELESAI') return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return j.mosqueName.toLowerCase().includes(q) || j.city.toLowerCase().includes(q);
    });
  }, [myJobs, query, tab]);

  return (
    <IspShell title="Penugasan Kampanye" showBack backHref="/partner/dashboard">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari masjid atau kota penugasan..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm"
          />
        </div>

        {/* Filter Tabs (Screen 09) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { key: 'SEMUA', label: `Semua (${counts.all})` },
              { key: 'BERJALAN', label: `Berjalan (${counts.running})` },
              { key: 'SELESAI', label: `Selesai (${counts.done})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                tab === item.key
                  ? 'bg-[#15803D] text-white'
                  : 'bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] px-3.5 py-2.5 text-xs text-[#102F60] dark:text-slate-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>Hanya menampilkan kampanye masjid yang ditugaskan resmi oleh admin platform.</span>
        </div>

        {/* Job Cards (Screen 09) */}
        <div className="space-y-3">
          {filtered.map((job) => (
            <Link
              key={job.id}
              href={`/partner/jobs/${job.id}`}
              className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={job.imageUrl}
                  alt={job.mosqueName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white truncate">
                      {job.mosqueName}
                    </h2>
                    <IspJobStatusBadge status={job.status} />
                  </div>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#1769C2]" />
                    {job.city}, {job.province}
                  </p>
                  <p className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 tabular-nums">
                    Target: {job.targetHouseholds} Rumah Tangga • Batas: {job.dueDate}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
              </div>
            </Link>
          ))}
          {filtered.length === 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center text-sm text-[#5B6474] dark:text-slate-300">
              Belum ada penugasan di kategori ini.
            </div>
          )}
        </div>
      </div>
    </IspShell>
  );
}
