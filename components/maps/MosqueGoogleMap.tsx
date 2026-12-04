'use client';

import { useApp } from '@/lib/store/AppContext';
import type { Campaign, Mosque } from '@/packages/schemas';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { AlertTriangle, Compass, ExternalLink, MapPin, Navigation } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

interface RouteSummary {
  distanceText: string;
  durationText: string;
  path: Array<{ lat: number; lng: number }>;
}

function DirectionsPolylineOverlay({ path }: { path: Array<{ lat: number; lng: number }> }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib || path.length < 2) return;
    const polyline = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: '#1769C2',
      strokeOpacity: 0.9,
      strokeWeight: 5,
      map,
    });
    return () => {
      polyline.setMap(null);
    };
  }, [map, mapsLib, path]);

  return null;
}

function InteractiveMapInner({
  mosques,
  campaigns,
  selectedMosqueId,
  onSelectMosque,
  userOrigin,
  onRequestOriginAndDirections,
}: {
  mosques: Mosque[];
  campaigns: Campaign[];
  selectedMosqueId: string;
  onSelectMosque: (id: string) => void;
  userOrigin: { lat: number; lng: number };
  onRequestOriginAndDirections: () => Promise<{ lat: number; lng: number }>;
}) {
  const routesLib = useMapsLibrary('routes');
  const [infoOpenId, setInfoOpenId] = useState<string | null>(selectedMosqueId);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const selectedMosque = mosques.find((m) => m.id === selectedMosqueId) || mosques[0];

  const computeRouteToSelected = useCallback(async () => {
    if (!routesLib || !selectedMosque) return;
    const origin = await onRequestOriginAndDirections();
    setRouteError(null);
    try {
      const RouteClass = (routesLib as unknown as {
        Route?: {
          computeRoutes: (req: unknown) => Promise<{
            routes?: Array<{
              distanceMeters?: number;
              durationMillis?: number;
              localizedValues?: { distance?: { text?: string }; duration?: { text?: string } };
              path?: Array<{ lat: () => number; lng: () => number }>;
            }>;
          }>;
        };
      }).Route;

      if (!RouteClass?.computeRoutes) {
        setRouteError('Gunakan tombol Google Maps Eksternal untuk petunjuk arah.');
        return;
      }

      const result = await RouteClass.computeRoutes({
        origin,
        destination: { lat: selectedMosque.lat, lng: selectedMosque.lng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
      });

      const first = result.routes?.[0];
      if (!first) {
        setRouteError('Rute belum tersedia untuk titik ini.');
        return;
      }

      const coords = (first.path ?? []).map((p) => ({ lat: p.lat(), lng: p.lng() }));
      setRouteSummary({
        distanceText:
          first.localizedValues?.distance?.text ||
          `${((first.distanceMeters || 1200) / 1000).toFixed(1)} km`,
        durationText: first.localizedValues?.duration?.text || '± 6 mnt',
        path: coords.length ? coords : [origin, { lat: selectedMosque.lat, lng: selectedMosque.lng }],
      });
    } catch {
      setRouteError('Rute interaktif belum aktif untuk kunci API ini — gunakan tautan Google Maps.');
    }
  }, [routesLib, selectedMosque, onRequestOriginAndDirections]);

  const center = selectedMosque
    ? { lat: selectedMosque.lat, lng: selectedMosque.lng }
    : { lat: -6.5971, lng: 106.806 };

  return (
    <div className="relative w-full h-full">
      <GoogleMap
        defaultCenter={center}
        defaultZoom={13}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        disableDefaultUI={false}
        className="w-full h-full"
      >
        {mosques.map((m) => {
          const camp = campaigns.find((c) => c.mosqueId === m.id);
          const isActive = camp?.status === 'ACTIVE';
          const isSelected = m.id === selectedMosque?.id;
          return (
            <AdvancedMarker
              key={m.id}
              position={{ lat: m.lat, lng: m.lng }}
              title={m.name}
              onClick={() => {
                onSelectMosque(m.id);
                setInfoOpenId(m.id);
              }}
            >
              <Pin
                background={isActive ? '#15803D' : isSelected ? '#1769C2' : '#102F60'}
                glyphColor="#FFFFFF"
                borderColor="#FFFFFF"
              />
            </AdvancedMarker>
          );
        })}

        {infoOpenId && selectedMosque && (
          <InfoWindow
            position={{ lat: selectedMosque.lat, lng: selectedMosque.lng }}
            onCloseClick={() => setInfoOpenId(null)}
          >
            <div className="p-1 max-w-[220px] text-[#172033]">
              <p className="font-bold text-sm leading-snug">{selectedMosque.name}</p>
              <p className="text-xs text-[#5B6474] mt-0.5">
                {selectedMosque.district}, {selectedMosque.city}
              </p>
              <Link
                href={`/masjid/${selectedMosque.slug}`}
                className="inline-block mt-2 text-xs font-semibold text-[#1769C2] hover:underline"
              >
                Lihat Detail Masjid →
              </Link>
            </div>
          </InfoWindow>
        )}

        {routeSummary && <DirectionsPolylineOverlay path={routeSummary.path} />}
      </GoogleMap>

      {(routeSummary || routeError) && (
        <div className="absolute top-3 left-3 right-3 sm:right-auto sm:max-w-xs z-20 bg-white/95 dark:bg-[#142646]/95 backdrop-blur-xs border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-3 shadow-md text-xs">
          {routeSummary ? (
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[#102F60] dark:text-white">Estimasi Rute ke Masjid</p>
                <p className="text-[#5B6474] dark:text-slate-300 mt-0.5 tabular-nums">
                  {routeSummary.distanceText} • {routeSummary.durationText}
                </p>
              </div>
              <Navigation className="w-4 h-4 text-[#15803D] shrink-0" />
            </div>
          ) : (
            <p className="text-amber-700 dark:text-amber-300">{routeError}</p>
          )}
        </div>
      )}

      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void computeRouteToSelected()}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#142646] text-[#102F60] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-md text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
        >
          <Navigation className="w-3.5 h-3.5 text-[#1769C2]" />
          Petunjuk Arah
        </button>
      </div>
    </div>
  );
}

export function MosqueGoogleMap({
  mosques,
  campaigns,
  selectedMosqueId,
  onSelectMosque,
  heightClass = 'h-[360px] md:h-[460px]',
}: {
  mosques: Mosque[];
  campaigns: Campaign[];
  selectedMosqueId: string;
  onSelectMosque: (id: string) => void;
  heightClass?: string;
}) {
  const { mapsApiKey, mapsQuotaExceeded } = useApp();
  const [userOrigin, setUserOrigin] = useState<{ lat: number; lng: number }>({
    lat: -6.6015,
    lng: 106.8012,
  });

  const selectedMosque = mosques.find((m) => m.id === selectedMosqueId) || mosques[0];

  const requestOrigin = useCallback(async (): Promise<{ lat: number; lng: number }> => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setUserOrigin(coords);
            resolve(coords);
          },
          () => resolve(userOrigin)
        );
      });
    }
    return userOrigin;
  }, [userOrigin]);

  const showFallback = !mapsApiKey || mapsQuotaExceeded;

  return (
    <div className="space-y-3">
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-2 z-30 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/80 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Kuota Google Maps API tercapai atau kunci tidak aktif.</strong> Tampilan peta beralih ke pratinjau lokasi aman.
          </div>
        </div>
      )}

      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#EBF5FB] dark:bg-[#0F1F3A]`}
      >
        {!showFallback ? (
          <APIProvider apiKey={mapsApiKey} language="id" region="ID" libraries={['marker']}>
            <InteractiveMapInner
              mosques={mosques}
              campaigns={campaigns}
              selectedMosqueId={selectedMosqueId}
              onSelectMosque={onSelectMosque}
              userOrigin={userOrigin}
              onRequestOriginAndDirections={requestOrigin}
            />
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col justify-between p-3.5 sm:p-4 overflow-y-auto bg-gradient-to-br from-[#EBF5FB] via-white to-emerald-50 dark:from-[#0F1F3A] dark:via-[#142646] dark:to-emerald-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold bg-white/90 dark:bg-slate-900/90 text-[#102F60] dark:text-white px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F]">
                <Compass className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                Peta Sebaran Masjid (Tersertifikasi)
              </span>
              <span className="text-[11px] font-medium text-[#5B6474] dark:text-slate-300">
                {mosques.length} titik masjid disetujui
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-auto py-3">
              {mosques.map((m) => {
                const isSelected = m.id === selectedMosque?.id;
                const camp = campaigns.find((c) => c.mosqueId === m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMosque(m.id)}
                    className={`min-w-0 text-left p-3 rounded-xl border transition flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-[#102F60] text-white border-[#102F60] shadow-md'
                        : 'bg-white/90 dark:bg-[#142646] text-[#172033] dark:text-white border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#1769C2]'
                    }`}
                  >
                    <MapPin
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isSelected ? 'text-[#56B8E8]' : 'text-[#15803D]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">{m.name}</p>
                      <p
                        className={`text-[11px] truncate ${
                          isSelected ? 'text-slate-200' : 'text-[#5B6474] dark:text-slate-300'
                        }`}
                      >
                        {m.district}, {m.city} • {m.distanceKm} km
                      </p>
                      <p
                        className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
                          isSelected ? 'text-emerald-300' : 'text-[#15803D] dark:text-emerald-400'
                        }`}
                      >
                        {camp?.validInterestsCount ?? 0}/{camp?.targetValidInterests ?? 25} minat
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-[#5B6474] dark:text-slate-400 leading-relaxed">
              Catatan privasi lokasi: Peta publik hanya menampilkan titik lokasi masjid yang telah disetujui, tidak pernah menampilkan alamat maupun koordinat rumah warga.
            </p>
          </div>
        )}
      </div>

      {selectedMosque && (
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={selectedMosque.imageUrl}
              alt={selectedMosque.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-sm text-[#172033] dark:text-white truncate">
                {selectedMosque.name}
              </p>
              <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                Kec. {selectedMosque.district}, {selectedMosque.city} • {selectedMosque.distanceKm} km
              </p>
              <p className="text-[11px] text-[#15803D] dark:text-emerald-400 font-semibold mt-0.5 tabular-nums truncate">
                Koordinat masjid: {selectedMosque.lat.toFixed(4)}, {selectedMosque.lng.toFixed(4)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${selectedMosque.lat},${selectedMosque.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-semibold text-[#172033] dark:text-slate-200 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              Google Maps
            </a>
            <Link
              href={`/masjid/${selectedMosque.slug}`}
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
