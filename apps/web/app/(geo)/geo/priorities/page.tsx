'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { byPriority, collectionPct, remainingInterests, useGeoProvinces } from '@/components/geo/provinceMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { ChevronRight, Info } from 'lucide-react';
import Link from 'next/link';

const nf = new Intl.NumberFormat('id-ID');

export default function GeoPrioritiesPage() {
  const provinces = useGeoProvinces();
  const ranked = [...(provinces.data ?? [])].sort(byPriority);

  return (
    <GeoShell title="Potensi & Prioritas" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">Prioritas Perluasan per Provinsi</h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Diurutkan dari jumlah masjid terverifikasi yang belum memiliki kampanye, lalu sisa minat yang dibutuhkan kampanye terbuka.
          </p>
        </div>

        {provinces.error ? (
          <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} />
        ) : provinces.loading && !provinces.data ? (
          <LoadingPanel label="Memuat prioritas provinsi..." />
        ) : ranked.length === 0 ? (
          <EmptyPanel title="Belum ada masjid terdaftar" />
        ) : (
          <ol className="space-y-3">
            {ranked.map((reg, index) => (
              <li key={reg.code}>
                <Link
                  href={`/geo/provinces/${reg.code}`}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#15803D]"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-400 font-extrabold text-sm flex items-center justify-center shrink-0 tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{reg.name}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      {nf.format(reg.mosques_without_campaign)} masjid siap tanpa kampanye • {nf.format(reg.campaigns_collecting)} kampanye
                      menghimpun • sisa {nf.format(remainingInterests(reg))} minat
                    </p>
                    <div className="h-1.5 rounded-full bg-[#E2E8F0] dark:bg-[#1E3A5F] overflow-hidden">
                      <div className="h-full bg-[#15803D]" style={{ width: `${collectionPct(reg)}%` }} />
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
                </Link>
              </li>
            ))}
          </ol>
        )}

        <p className="flex items-start gap-2 text-[11px] text-[#5B6474] dark:text-slate-400">
          <Info className="w-4 h-4 shrink-0" />
          Bilah menunjukkan persentase minat terkumpul terhadap target kampanye yang sedang terbuka di provinsi tersebut.
        </p>
      </div>
    </GeoShell>
  );
}
