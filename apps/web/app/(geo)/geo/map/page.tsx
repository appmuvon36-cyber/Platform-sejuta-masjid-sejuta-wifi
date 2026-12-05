'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { MosqueGoogleMap } from '@/components/maps/MosqueGoogleMap';
import { useApp } from '@/lib/store/AppContext';
import { ChevronRight, Layers, MapPin, Search } from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

export default function GeoMapPage() {
  const { mosques, campaigns } = useApp();
  const [query, setQuery] = useState('');
  const [layer, setLayer] = useState<'ALL' | 'P1' | 'GOOD'>('ALL');
  const [selectedMosqueId, setSelectedMosqueId] = useState(mosques[0]?.id || 'mosque-al-ikhlas');

  const approvedMosques = useMemo(
    () =>
      mosques.filter((m) => {
        if (m.verificationStatus !== 'APPROVED') return false;
        const matchQ =
          m.name.toLowerCase().includes(query.toLowerCase()) ||
          m.city.toLowerCase().includes(query.toLowerCase()) ||
          m.district.toLowerCase().includes(query.toLowerCase());
        if (!matchQ) return false;
        if (layer === 'P1') return m.city.includes('Bogor');
        if (layer === 'GOOD') return m.distanceKm <= 6;
        return true;
      }),
    [mosques, query, layer]
  );

  const selectedMosque =
    approvedMosques.find((m) => m.id === selectedMosqueId) || approvedMosques[0] || mosques[0];

  return (
    <GeoShell title="Peta Masjid" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari masjid, lokasi, atau wilayah..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B6474] dark:text-slate-300">
            <Layers className="w-4 h-4 text-[#1769C2]" /> Layer:
          </span>
          {[
            { id: 'ALL', label: 'Semua' },
            { id: 'P1', label: 'Prioritas P1' },
            { id: 'GOOD', label: 'Cakupan Baik' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayer(item.id as 'ALL' | 'P1' | 'GOOD')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                layer === item.id
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-white dark:bg-[#142646] text-[#5B6474] dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <MosqueGoogleMap
          mosques={approvedMosques.length ? approvedMosques : mosques.slice(0, 4)}
          campaigns={campaigns}
          selectedMosqueId={selectedMosque?.id || selectedMosqueId}
          onSelectMosque={setSelectedMosqueId}
          heightClass="h-[340px] sm:h-[420px]"
        />

        {selectedMosque && (
          <div className="rounded-2xl bg-[#102F60] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#56B8E8] uppercase">Masjid Terpilih pada Peta</p>
              <p className="text-sm font-extrabold truncate">{selectedMosque.name}</p>
              <p className="text-xs text-slate-300 truncate">
                {selectedMosque.district}, {selectedMosque.city}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href={`/geo/mosques/${selectedMosque.id}`}
                className="min-h-[38px] px-3 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center"
              >
                Detail Lokasi
              </Link>
              <Link
                href="/geo/feasibility"
                className="min-h-[38px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold inline-flex items-center"
              >
                Kelayakan
              </Link>
              <Link
                href="/geo/coverage"
                className="min-h-[38px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold inline-flex items-center"
              >
                Cakupan
              </Link>
            </div>
          </div>
        )}

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Masjid Terdekat ({approvedMosques.length})
            </h2>
            <Link
              href={`/geo/mosques/${selectedMosque?.id || selectedMosqueId}`}
              className="text-xs font-bold text-[#15803D] dark:text-emerald-400 hover:underline"
            >
              Analisis Masjid Terpilih →
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
            {approvedMosques.map((m) => (
              <Link
                key={m.id}
                href={`/geo/mosques/${m.id}`}
                className="py-3 flex items-center justify-between gap-3 hover:opacity-80"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MapPin className="w-4 h-4 text-[#15803D] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white truncate">
                      {m.name}
                    </p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-300 truncate">
                      {m.district}, {m.city} • {m.distanceKm} km
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </GeoShell>
  );
}
