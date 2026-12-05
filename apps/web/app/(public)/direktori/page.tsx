'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel, LoadMoreButton } from '@/components/portal/ApiStates';
import { MosqueCard } from '@/components/portal/MosqueCard';
import { PublicShell } from '@/components/portal/PublicShell';
import { PublicMosqueMap } from '@/components/maps/PublicMosqueMap';
import { useDebounced } from '@/lib/api/useDebounced';
import { usePagedList } from '@/lib/api/usePagedList';
import { useResource } from '@/lib/api/useResource';
import { listCities, listProvinces, listPublicMosques } from '@sejuta/api-client';
import { List, Map as MapIcon, Search } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

const FILTER_CLASS =
  'w-full sm:w-auto min-w-0 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-2.5 sm:px-3 text-xs font-semibold truncate';

function DirektoriContent() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [provinceCode, setProvinceCode] = useState('');
  const [cityCode, setCityCode] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const q = useDebounced(query.trim());

  const provinces = useResource((signal) => listProvinces(signal), []);
  const cities = useResource((signal) => listCities(provinceCode, signal), [provinceCode], Boolean(provinceCode));
  const mosques = usePagedList(
    (cursor, signal) =>
      listPublicMosques(
        {
          q: q.length >= 2 ? q : undefined,
          provinceCode: provinceCode || undefined,
          cityCode: cityCode || undefined,
          cursor,
        },
        signal,
      ),
    [q, provinceCode, cityCode],
  );

  const reset = () => {
    setQuery('');
    setProvinceCode('');
    setCityCode('');
  };

  return (
    <PublicShell title="Direktori Masjid" showBack>
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Direktori Masjid</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Temukan masjid terverifikasi beserta status kampanyenya.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <label htmlFor="mosque-search" className="sr-only">
              Cari masjid
            </label>
            <input
              id="mosque-search"
              type="search"
              value={query}
              maxLength={80}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama masjid, kecamatan, atau kota..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={provinceCode}
                onChange={(e) => {
                  setProvinceCode(e.target.value);
                  setCityCode('');
                }}
                aria-label="Filter provinsi"
                className={FILTER_CLASS}
              >
                <option value="">Semua Provinsi</option>
                {(provinces.data ?? []).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={cityCode}
                onChange={(e) => setCityCode(e.target.value)}
                disabled={!provinceCode}
                aria-label="Filter kota atau kabupaten"
                className={`${FILTER_CLASS} disabled:opacity-60`}
              >
                <option value="">Semua Kota/Kab</option>
                {(provinceCode ? (cities.data ?? []) : []).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F] w-full md:w-auto shrink-0">
              {(
                [
                  { mode: 'list', label: 'Daftar', icon: List },
                  { mode: 'map', label: 'Peta', icon: MapIcon },
                ] as const
              ).map(({ mode, label, icon: Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  aria-pressed={viewMode === mode}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                    viewMode === mode ? 'bg-[#102F60] text-white' : 'text-[#5B6474]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mosques.error ? (
          <ApiErrorPanel error={mosques.error} />
        ) : mosques.loading && mosques.items.length === 0 ? (
          <LoadingPanel label="Memuat direktori masjid..." />
        ) : mosques.items.length === 0 ? (
          <EmptyPanel title="Belum ada masjid terverifikasi yang cocok dengan pencarian.">
            <button type="button" onClick={reset} className="text-xs font-bold text-[#1769C2] hover:underline">
              Reset Semua Filter
            </button>
          </EmptyPanel>
        ) : (
          <>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-400 tabular-nums">
              Menampilkan {mosques.items.length} masjid terverifikasi
            </p>
            {viewMode === 'list' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {mosques.items.map((mosque) => (
                  <MosqueCard key={mosque.id} mosque={mosque} />
                ))}
              </div>
            ) : (
              <PublicMosqueMap mosques={mosques.items} />
            )}
            {mosques.hasMore && <LoadMoreButton onClick={mosques.loadMore} loading={mosques.loading} />}
          </>
        )}
      </div>
    </PublicShell>
  );
}

export default function DirektoriPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat direktori masjid...</div>}>
      <DirektoriContent />
    </Suspense>
  );
}
