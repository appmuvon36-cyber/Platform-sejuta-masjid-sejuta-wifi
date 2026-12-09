'use client';

import { OpenMap, type OpenMapMarker, type OpenMapView } from '@/components/maps/OpenMap';
import { areaLabel } from '@/lib/api/labels';
import { INDONESIA_CENTER, NATIONAL_ZOOM, osmDirectionsUrl } from '@/lib/maps/geo';
import type { MosqueSummary } from '@sejuta/api-client';
import { Compass, ExternalLink, Navigation } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

type Located = MosqueSummary & { location: NonNullable<MosqueSummary['location']> };

function hasLocation(m: MosqueSummary): m is Located {
  return m.location !== null;
}

/**
 * Map of verified public mosques (GET /public/mosques). Only mosque points are
 * shown; household addresses and pins never leave the API.
 */
export function PublicMosqueMap({
  mosques,
  heightClass = 'h-[360px] md:h-[460px]',
}: {
  mosques: MosqueSummary[];
  heightClass?: string;
}) {
  const located = useMemo(() => mosques.filter(hasLocation), [mosques]);
  const [selectedId, setSelectedId] = useState<string | null>(located[0]?.id ?? null);
  const selected = located.find((m) => m.id === selectedId) ?? located[0];

  // Frame all listed mosques; a tap on a marker only changes the selection.
  const view = useMemo<OpenMapView>(
    () =>
      located.length > 0
        ? { bounds: located.map((m) => ({ lat: m.location.latitude, lng: m.location.longitude })), maxZoom: 15 }
        : { center: INDONESIA_CENTER, zoom: NATIONAL_ZOOM },
    [located],
  );

  const markers = useMemo<OpenMapMarker[]>(
    () =>
      located.map((m) => ({
        id: m.id,
        point: { lat: m.location.latitude, lng: m.location.longitude },
        color: m.id === selected?.id ? '#1769C2' : m.featured_campaign?.accepting_interest ? '#15803D' : '#102F60',
        title: m.name,
      })),
    [located, selected?.id],
  );

  return (
    <div className="space-y-3">
      <div className="relative">
        <OpenMap
          view={view}
          markers={markers}
          onMarkerClick={setSelectedId}
          ariaLabel="Peta sebaran masjid terverifikasi"
          className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#EBF5FB] dark:bg-[#0F1F3A]`}
        />
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold bg-white/95 dark:bg-[#142646]/95 text-[#102F60] dark:text-white px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xs">
            <Compass className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            {located.length} titik masjid terverifikasi
          </span>
        </div>
      </div>
      <p className="text-[11px] text-[#5B6474] dark:text-slate-400 leading-relaxed">
        Catatan privasi lokasi: peta publik hanya menampilkan titik masjid terverifikasi, tidak pernah alamat maupun titik rumah warga.
      </p>

      {selected && (
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm text-[#172033] dark:text-white truncate">{selected.name}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{areaLabel(selected.area)}</p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
            <a
              href={osmDirectionsUrl({ lat: selected.location.latitude, lng: selected.location.longitude })}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-semibold text-[#172033] dark:text-slate-200 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              Petunjuk Arah
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <Link
              href={`/masjid/${selected.slug}`}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-semibold inline-flex items-center justify-center"
            >
              Lihat Detail →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
