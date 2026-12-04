'use client';

import { MosqueGoogleMap } from '@/components/maps/MosqueGoogleMap';
import { MosqueCard } from '@/components/portal/MosqueCard';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { List, Map as MapIcon, Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';

function DirektoriContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const { mosques, campaigns } = useApp();

  const [query, setQuery] = useState(initialQuery);
  const [cityFilter, setCityFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedMapMosqueId, setSelectedMapMosqueId] = useState(mosques[0]?.id || '');

  const cities = useMemo(() => ['Semua', ...Array.from(new Set(mosques.map((m) => m.city)))], [mosques]);

  const filtered = useMemo(() => {
    return mosques.filter((m) => {
      const q = query.trim().toLowerCase();
      const matchesQ =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.district.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.address.toLowerCase().includes(q);
      const matchesCity = cityFilter === 'Semua' || m.city === cityFilter;
      const camp = campaigns.find((c) => c.mosqueId === m.id);
      const matchesStatus =
        statusFilter === 'Semua' ||
        (statusFilter === 'AKTIF_WIFI' && camp?.status === 'ACTIVE') ||
        (statusFilter === 'KAMPANYE' && camp?.status === 'COLLECTING') ||
        (statusFilter === 'VALIDASI' && camp?.status === 'ISP_VALIDATION');
      return matchesQ && matchesCity && matchesStatus;
    });
  }, [mosques, campaigns, query, cityFilter, statusFilter]);

  return (
    <PublicShell title="Direktori Masjid" showBack>
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Direktori Masjid
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Temukan dan jelajahi masjid terverifikasi di sekitar Anda beserta status kampanyenya.
          </p>
        </div>

        {/* Search + Filter Controls */}
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama masjid, kecamatan, atau kota..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                aria-label="Filter Kota atau Kabupaten"
                className="w-full sm:w-auto min-w-0 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-2.5 sm:px-3 text-xs font-semibold truncate"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Semua' ? 'Semua Kota/Kab' : c}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter Status Program"
                className="w-full sm:w-auto min-w-0 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-2.5 sm:px-3 text-xs font-semibold truncate"
              >
                <option value="Semua">Semua Status</option>
                <option value="KAMPANYE">Tahap Kampanye (25)</option>
                <option value="VALIDASI">Validasi ISP</option>
                <option value="AKTIF_WIFI">Free WiFi Aktif</option>
              </select>

              <Link
                href="/pencarian"
                className="col-span-2 sm:col-span-1 min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-semibold text-[#1769C2] inline-flex items-center justify-center"
              >
                Filter Lanjutan
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F] w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                  viewMode === 'list' ? 'bg-[#102F60] text-white' : 'text-[#5B6474]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Daftar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                  viewMode === 'map' ? 'bg-[#102F60] text-white' : 'text-[#5B6474]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Peta
              </button>
            </div>
          </div>
        </div>

        <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-400 tabular-nums">
          Menampilkan {filtered.length} masjid terverifikasi • Urutkan: Terdekat
        </p>

        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center space-y-2">
            <p className="font-bold text-sm text-[#102F60] dark:text-white">
              Tidak ada masjid yang cocok dengan filter pencarian.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCityFilter('Semua');
                setStatusFilter('Semua');
              }}
              className="text-xs font-bold text-[#1769C2] hover:underline"
            >
              Reset Semua Filter
            </button>
          </div>
        ) : viewMode === 'list' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((mosque) => (
              <MosqueCard
                key={mosque.id}
                mosque={mosque}
                campaign={campaigns.find((c) => c.mosqueId === mosque.id)}
              />
            ))}
          </div>
        ) : (
          <MosqueGoogleMap
            mosques={filtered}
            campaigns={campaigns}
            selectedMosqueId={selectedMapMosqueId}
            onSelectMosque={setSelectedMapMosqueId}
          />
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
