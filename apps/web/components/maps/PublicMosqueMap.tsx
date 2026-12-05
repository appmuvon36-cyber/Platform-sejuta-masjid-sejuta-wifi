'use client';

import { areaLabel } from '@/lib/api/labels';
import { useApp } from '@/lib/store/AppContext';
import type { MosqueSummary } from '@sejuta/api-client';
import { AdvancedMarker, APIProvider, InfoWindow, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { AlertTriangle, Compass, ExternalLink, MapPin, Navigation } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

/** Geographic centre of Indonesia, used when no mosque on the page has a location. */
const INDONESIA_CENTER = { lat: -2.548926, lng: 118.014863 };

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
  const { mapsApiKey, mapsQuotaExceeded } = useApp();
  const located = mosques.filter(hasLocation);
  const [selectedId, setSelectedId] = useState<string | null>(located[0]?.id ?? null);
  const [infoOpen, setInfoOpen] = useState(false);
  const selected = located.find((m) => m.id === selectedId) ?? located[0];
  const showFallback = !mapsApiKey || mapsQuotaExceeded;
  const center = selected ? { lat: selected.location.latitude, lng: selected.location.longitude } : INDONESIA_CENTER;

  return (
    <div className="space-y-3">
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/80 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Kuota Google Maps API tercapai atau kunci tidak aktif.</strong> Tampilan beralih ke daftar lokasi.
          </div>
        </div>
      )}

      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#EBF5FB] dark:bg-[#0F1F3A]`}
      >
        {!showFallback ? (
          <APIProvider apiKey={mapsApiKey} language="id" region="ID" libraries={['marker']}>
            <GoogleMap
              defaultCenter={center}
              defaultZoom={located.length > 1 ? 11 : selected ? 15 : 5}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              className="w-full h-full"
            >
              {located.map((m) => (
                <AdvancedMarker
                  key={m.id}
                  position={{ lat: m.location.latitude, lng: m.location.longitude }}
                  title={m.name}
                  onClick={() => {
                    setSelectedId(m.id);
                    setInfoOpen(true);
                  }}
                >
                  <Pin
                    background={m.id === selected?.id ? '#1769C2' : m.featured_campaign?.accepting_interest ? '#15803D' : '#102F60'}
                    glyphColor="#FFFFFF"
                    borderColor="#FFFFFF"
                  />
                </AdvancedMarker>
              ))}
              {infoOpen && selected && (
                <InfoWindow
                  position={{ lat: selected.location.latitude, lng: selected.location.longitude }}
                  onCloseClick={() => setInfoOpen(false)}
                >
                  <div className="p-1 max-w-[220px] text-[#172033]">
                    <p className="font-bold text-sm leading-snug">{selected.name}</p>
                    <p className="text-xs text-[#5B6474] mt-0.5">{areaLabel(selected.area, 'city')}</p>
                    <Link href={`/masjid/${selected.slug}`} className="inline-block mt-2 text-xs font-semibold text-[#1769C2] hover:underline">
                      Lihat Detail Masjid →
                    </Link>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col justify-between p-3.5 sm:p-4 overflow-y-auto bg-gradient-to-br from-[#EBF5FB] via-white to-emerald-50 dark:from-[#0F1F3A] dark:via-[#142646] dark:to-emerald-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold bg-white/90 dark:bg-slate-900/90 text-[#102F60] dark:text-white px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F]">
                <Compass className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                Peta Sebaran Masjid Terverifikasi
              </span>
              <span className="text-[11px] font-medium text-[#5B6474] dark:text-slate-300">{located.length} titik masjid</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-auto py-3">
              {located.map((m) => {
                const isSelected = m.id === selected?.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedId(m.id)}
                    className={`min-w-0 text-left p-3 rounded-xl border transition flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-[#102F60] text-white border-[#102F60] shadow-md'
                        : 'bg-white/90 dark:bg-[#142646] text-[#172033] dark:text-white border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#1769C2]'
                    }`}
                  >
                    <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-[#56B8E8]' : 'text-[#15803D]'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">{m.name}</p>
                      <p className={`text-[11px] truncate ${isSelected ? 'text-slate-200' : 'text-[#5B6474] dark:text-slate-300'}`}>
                        {areaLabel(m.area, 'city')}
                      </p>
                      {m.featured_campaign && (
                        <p className={`text-[11px] font-semibold mt-0.5 tabular-nums ${isSelected ? 'text-emerald-300' : 'text-[#15803D] dark:text-emerald-400'}`}>
                          {m.featured_campaign.progress.valid_interest_count}/{m.featured_campaign.progress.target_interest_count} minat
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400 leading-relaxed">
              Catatan privasi lokasi: peta publik hanya menampilkan titik masjid terverifikasi, tidak pernah alamat maupun titik rumah warga.
            </p>
          </div>
        )}
      </div>

      {selected && (
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm text-[#172033] dark:text-white truncate">{selected.name}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{areaLabel(selected.area)}</p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selected.location.latitude},${selected.location.longitude}`}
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
