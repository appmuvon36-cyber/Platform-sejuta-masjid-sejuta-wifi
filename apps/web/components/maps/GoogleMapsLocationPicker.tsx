'use client';

import { useApp } from '@/lib/store/AppContext';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  LocateFixed,
  MapPin,
} from 'lucide-react';
import { useEffect, useState } from 'react';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

interface GoogleMapsLocationPickerProps {
  label: string;
  helperText?: string;
  value: LatLngPoint | null;
  defaultCenter: LatLngPoint;
  referencePoint?: LatLngPoint;
  referenceLabel?: string;
  onChange: (point: LatLngPoint) => void;
  required?: boolean;
}

function roundCoord(val: number): number {
  return Number(val.toFixed(6));
}

function MapCameraSync({
  centerLat,
  centerLng,
  hasValue,
}: {
  centerLat: number;
  centerLng: number;
  hasValue: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (hasValue) {
      map.panTo({ lat: centerLat, lng: centerLng });
    }
  }, [map, centerLat, centerLng, hasValue]);

  return null;
}

function InteractiveGoogleMapPicker({
  activeCenter,
  value,
  referencePoint,
  referenceLabel,
  onSelectPoint,
  onAuthOrLoadFailure,
}: {
  activeCenter: LatLngPoint;
  value: LatLngPoint | null;
  referencePoint?: LatLngPoint;
  referenceLabel?: string;
  onSelectPoint: (pt: LatLngPoint) => void;
  onAuthOrLoadFailure: () => void;
}) {
  const status = useApiLoadingStatus();

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      onAuthOrLoadFailure();
    }
  }, [status, onAuthOrLoadFailure]);

  return (
    <div className="relative w-full h-[240px] sm:h-[280px] rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#EBF5FB] dark:bg-[#0F1F3A]">
      <GoogleMap
        defaultCenter={activeCenter}
        defaultZoom={16}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        className="w-full h-full"
        onClick={(ev) => {
          const latLng = ev.detail.latLng;
          if (!latLng) return;
          onSelectPoint({
            lat: roundCoord(latLng.lat),
            lng: roundCoord(latLng.lng),
          });
        }}
      >
        <MapCameraSync
          centerLat={activeCenter.lat}
          centerLng={activeCenter.lng}
          hasValue={Boolean(value)}
        />

        {referencePoint && (
          <AdvancedMarker
            position={{ lat: referencePoint.lat, lng: referencePoint.lng }}
            title={referenceLabel || 'Lokasi Masjid Acuan'}
          >
            <Pin
              background="#102F60"
              borderColor="#FFFFFF"
              glyphColor="#FFFFFF"
              scale={0.9}
            />
          </AdvancedMarker>
        )}

        {value && (
          <AdvancedMarker
            position={{ lat: value.lat, lng: value.lng }}
            draggable={true}
            title="Titik lokasi terpilih (geser untuk menyesuaikan)"
            onDragEnd={(ev) => {
              const pos = ev.latLng;
              if (!pos) return;
              onSelectPoint({
                lat: roundCoord(pos.lat()),
                lng: roundCoord(pos.lng()),
              });
            }}
          >
            <Pin
              background="#15803D"
              borderColor="#FFFFFF"
              glyphColor="#FFFFFF"
              scale={1.1}
            />
          </AdvancedMarker>
        )}
      </GoogleMap>

      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex justify-between items-start gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 dark:bg-[#142646]/95 px-2.5 py-1 text-[11px] font-semibold text-[#102F60] dark:text-white shadow-xs border border-[#E2E8F0] dark:border-[#1E3A5F]">
          <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
          Ketuk peta atau geser pin hijau
        </span>
      </div>
    </div>
  );
}

export function GoogleMapsLocationPicker({
  label,
  helperText,
  value,
  defaultCenter,
  referencePoint,
  referenceLabel,
  onChange,
  required = false,
}: GoogleMapsLocationPickerProps) {
  const { mapsApiKey, mapsQuotaExceeded, setMapsQuotaExceeded } = useApp();
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [apiLoadFailed, setApiLoadFailed] = useState(false);

  const activeCenter = value || defaultCenter;
  const useFallbackPicker = !mapsApiKey || mapsQuotaExceeded || apiLoadFailed;

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Browser perangkat Anda tidak mendukung akses lokasi GPS otomatis. Silakan ketuk titik pada peta.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({
          lat: roundCoord(pos.coords.latitude),
          lng: roundCoord(pos.coords.longitude),
        });
      },
      () => {
        setLocating(false);
        setGeoError('Izin lokasi belum aktif. Silakan izinkan akses lokasi di browser atau tandai titik langsung pada peta.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFallbackCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    // Maps roughly +/- 0.008 deg (~900m) around defaultCenter
    const nextLat = roundCoord(defaultCenter.lat - relY * 0.016);
    const nextLng = roundCoord(defaultCenter.lng + relX * 0.016);
    onChange({ lat: nextLat, lng: nextLng });
  };

  const fallbackPinPercent = value
    ? {
        x: Math.min(92, Math.max(8, ((value.lng - defaultCenter.lng) / 0.016 + 0.5) * 100)),
        y: Math.min(90, Math.max(10, (0.5 - (value.lat - defaultCenter.lat) / 0.016) * 100)),
      }
    : null;

  return (
    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3.5 sm:p-4 space-y-3 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#102F60] dark:text-white">
            {label} {required ? <span className="text-[#B91C1C]">*</span> : null}
          </p>
          {helperText && (
            <p className="text-[11px] text-[#5B6474] dark:text-slate-300 mt-0.5 leading-relaxed">
              {helperText}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="min-h-[40px] px-3 rounded-xl bg-[#1769C2] hover:bg-[#1356A0] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
        >
          <LocateFixed className="w-3.5 h-3.5 shrink-0" />
          <span>{locating ? 'Mencari GPS...' : 'Gunakan Lokasi Saat Ini'}</span>
        </button>
      </div>

      {geoError && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{geoError}</span>
        </div>
      )}

      {!useFallbackPicker ? (
        <APIProvider apiKey={mapsApiKey} language="id" region="ID" libraries={['marker']}>
          <InteractiveGoogleMapPicker
            activeCenter={activeCenter}
            value={value}
            referencePoint={referencePoint}
            referenceLabel={referenceLabel}
            onSelectPoint={(pt) => {
              setGeoError(null);
              onChange(pt);
            }}
            onAuthOrLoadFailure={() => {
              setApiLoadFailed(true);
              setMapsQuotaExceeded(true);
            }}
          />
        </APIProvider>
      ) : (
        <div className="space-y-2">
          <div
            role="button"
            tabIndex={0}
            aria-label="Kanvas penentuan titik koordinat lokasi"
            onClick={handleFallbackCanvasClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChange({ lat: roundCoord(defaultCenter.lat), lng: roundCoord(defaultCenter.lng) });
              }
            }}
            className="relative w-full h-[220px] sm:h-[250px] rounded-xl overflow-hidden border border-dashed border-[#1769C2]/50 bg-gradient-to-br from-[#EBF5FB] via-white to-emerald-50 dark:from-[#0A1628] dark:via-[#142646] dark:to-emerald-950/30 cursor-crosshair select-none"
          >
            {/* Subtle coordinate grid */}
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #94A3B8 1px, transparent 1px), linear-gradient(to bottom, #94A3B8 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 dark:bg-[#142646]/95 px-2.5 py-1 text-[11px] font-semibold text-[#102F60] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F]">
                <Crosshair className="w-3.5 h-3.5 text-[#1769C2] shrink-0" />
                Ketuk area peta untuk menandai titik akurat
              </span>
            </div>

            {referencePoint && (
              <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                title={referenceLabel || 'Titik Acuan'}
              >
                <div className="w-6 h-6 rounded-full bg-[#102F60] text-white flex items-center justify-center shadow-md border-2 border-white">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                {referenceLabel && (
                  <span className="mt-1 px-2 py-0.5 rounded-md bg-white/95 dark:bg-[#142646]/95 text-[10px] font-bold text-[#102F60] dark:text-white shadow-xs whitespace-nowrap max-w-[160px] truncate">
                    {referenceLabel}
                  </span>
                )}
              </div>
            )}

            {fallbackPinPercent && (
              <div
                className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center pointer-events-none"
                style={{ left: `${fallbackPinPercent.x}%`, top: `${fallbackPinPercent.y}%` }}
              >
                <div className="w-7 h-7 rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-lg border-2 border-white">
                  <MapPin className="w-4 h-4" />
                </div>
                <span className="mt-0.5 px-2 py-0.5 rounded-md bg-[#15803D] text-white text-[10px] font-bold shadow-xs whitespace-nowrap">
                  Titik Dipilih
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange({
                  lat: roundCoord(defaultCenter.lat + 0.00035),
                  lng: roundCoord(defaultCenter.lng - 0.00035),
                });
              }}
              className="absolute bottom-2.5 right-2.5 min-h-[36px] px-3 rounded-lg bg-white/95 dark:bg-[#142646]/95 border border-[#E2E8F0] dark:border-[#1E3A5F] text-[11px] font-bold text-[#102F60] dark:text-white shadow-xs hover:bg-slate-50"
            >
              Tandai di Sekitar Lokasi Acuan
            </button>
          </div>
          {mapsQuotaExceeded && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300">
              Peta interaktif beralih ke mode penanda koordinat cadangan. Titik lokasi dan koordinat GPS tetap tersimpan akurat.
            </p>
          )}
        </div>
      )}

      {/* Status Koordinat Terpilih */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 min-w-0">
        {value ? (
          <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#15803D] dark:text-emerald-400 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-mono truncate">
              Titik terkunci: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
            </span>
          </div>
        ) : (
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            Belum ada titik lokasi dipilih — ketuk peta atau gunakan GPS saat ini.
          </p>
        )}

        {value && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${value.lat},${value.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[#1769C2] dark:text-[#56B8E8] inline-flex items-center gap-1 hover:underline shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            Cek di Google Maps
          </a>
        )}
      </div>
    </div>
  );
}
