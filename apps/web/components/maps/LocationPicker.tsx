'use client';

import { OpenMap, type OpenMapMarker, type OpenMapView } from '@/components/maps/OpenMap';
import {
  BUILDING_ZOOM,
  INDONESIA_CENTER,
  NATIONAL_ZOOM,
  osmPointUrl,
  roundCoord,
  type LatLngPoint,
} from '@/lib/maps/geo';
import { GEOCODE_QUERY_MAX, GEOCODE_QUERY_MIN, searchPlaces, type PlaceResult } from '@/lib/maps/geocode';
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

/** Zoom used around a reference point (the campaign mosque) before a pin is placed. */
const NEIGHBOURHOOD_ZOOM = 16;

interface LocationPickerProps {
  label: string;
  helperText?: string;
  value: LatLngPoint | null;
  /** Where the map opens when there is no value yet; without it the map shows all of Indonesia. */
  defaultCenter?: LatLngPoint;
  referencePoint?: LatLngPoint;
  referenceLabel?: string;
  onChange: (point: LatLngPoint) => void;
  required?: boolean;
}

/**
 * Pin picker on an OpenStreetMap map: tap the map, drag the green pin, use the
 * device GPS, or search a street or place name to move the map there.
 */
export function LocationPicker({
  label,
  helperText,
  value,
  defaultCenter,
  referencePoint,
  referenceLabel,
  onChange,
  required = false,
}: LocationPickerProps) {
  const [focus, setFocus] = useState<OpenMapView | null>(value ? { center: value, zoom: BUILDING_ZOOM } : null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const searchAbort = useRef<AbortController | null>(null);

  const view: OpenMapView =
    focus ??
    (defaultCenter ? { center: defaultCenter, zoom: NEIGHBOURHOOD_ZOOM } : { center: INDONESIA_CENTER, zoom: NATIONAL_ZOOM });

  const markers = useMemo<OpenMapMarker[]>(() => {
    const list: OpenMapMarker[] = [];
    if (referencePoint) {
      list.push({ id: 'reference', point: referencePoint, color: '#102F60', title: referenceLabel || 'Lokasi masjid acuan' });
    }
    if (value) {
      list.push({ id: 'selected', point: value, color: '#15803D', title: 'Titik lokasi terpilih (geser untuk menyesuaikan)', draggable: true });
    }
    return list;
  }, [referencePoint, referenceLabel, value]);

  const select = (point: LatLngPoint) => {
    setNotice(null);
    onChange(point);
  };

  const handleUseCurrentLocation = () => {
    setNotice(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNotice('Browser perangkat Anda tidak mendukung akses lokasi GPS otomatis. Silakan ketuk titik pada peta.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const point = { lat: roundCoord(pos.coords.latitude), lng: roundCoord(pos.coords.longitude) };
        setFocus({ center: point, zoom: BUILDING_ZOOM });
        onChange(point);
      },
      () => {
        setLocating(false);
        setNotice('Izin lokasi belum aktif. Silakan izinkan akses lokasi di browser atau tandai titik langsung pada peta.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const runSearch = async () => {
    const text = query.trim();
    if (text.length < GEOCODE_QUERY_MIN) {
      setNotice(`Ketik minimal ${GEOCODE_QUERY_MIN} karakter nama jalan, kelurahan, atau tempat terdekat.`);
      return;
    }
    searchAbort.current?.abort();
    const controller = new AbortController();
    searchAbort.current = controller;
    setNotice(null);
    setSearching(true);
    try {
      const found = await searchPlaces(text, controller.signal);
      setResults(found);
    } catch (err) {
      if (controller.signal.aborted) return;
      setResults(null);
      setNotice(err instanceof Error ? err.message : 'Pencarian lokasi gagal.');
    } finally {
      if (searchAbort.current === controller) setSearching(false);
    }
  };

  const goToResult = (place: PlaceResult) => {
    setResults(null);
    setFocus({ center: place.point, zoom: BUILDING_ZOOM });
    setNotice(null);
  };

  return (
    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3.5 sm:p-4 space-y-3 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#102F60] dark:text-white">
            {label} {required ? <span className="text-[#B91C1C]">*</span> : null}
          </p>
          {helperText && <p className="text-[11px] text-[#5B6474] dark:text-slate-300 mt-0.5 leading-relaxed">{helperText}</p>}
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

      <div className="space-y-1.5">
        <div className="flex gap-2">
          <input
            type="search"
            value={query}
            maxLength={GEOCODE_QUERY_MAX}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // The picker sits inside forms: Enter searches instead of submitting.
              if (e.key === 'Enter') {
                e.preventDefault();
                void runSearch();
              }
            }}
            placeholder="Cari nama jalan, kelurahan, atau tempat terdekat"
            aria-label="Cari lokasi pada peta"
            className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 text-xs sm:text-sm text-[#172033] dark:text-white placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => void runSearch()}
            disabled={searching}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Cari
          </button>
        </div>
        <p className="text-[10px] text-[#5B6474] dark:text-slate-400 leading-relaxed">
          Pencarian memakai data OpenStreetMap. Cukup ketik nama jalan atau tempat, tanpa nomor rumah dan nama pribadi.
        </p>

        {results && (
          <div className="rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] overflow-hidden">
            {results.length === 0 ? (
              <p className="px-3 py-2.5 text-[11px] text-[#5B6474] dark:text-slate-300">
                Lokasi tidak ditemukan. Coba nama jalan atau kelurahan lain, atau geser peta secara manual.
              </p>
            ) : (
              results.map((place) => (
                <button
                  key={`${place.point.lat},${place.point.lng},${place.name}`}
                  type="button"
                  onClick={() => goToResult(place)}
                  className="w-full text-left px-3 py-2.5 text-[11px] sm:text-xs text-[#172033] dark:text-slate-100 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] flex items-start gap-2"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#1769C2] shrink-0 mt-0.5" />
                  <span className="min-w-0">{place.name}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="relative">
        <OpenMap
          view={view}
          markers={markers}
          onMapClick={select}
          onMarkerDragEnd={(id, point) => {
            if (id === 'selected') select(point);
          }}
          ariaLabel={`Peta untuk ${label}`}
          className="w-full h-[240px] sm:h-[280px] rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#EBF5FB] dark:bg-[#0F1F3A]"
        />
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex justify-between items-start gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 dark:bg-[#142646]/95 px-2.5 py-1 text-[11px] font-semibold text-[#102F60] dark:text-white shadow-xs border border-[#E2E8F0] dark:border-[#1E3A5F]">
            <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            {value ? 'Geser pin hijau untuk menyesuaikan' : 'Ketuk titik lokasi pada peta'}
          </span>
        </div>
      </div>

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
            href={osmPointUrl(value)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[#1769C2] dark:text-[#56B8E8] inline-flex items-center gap-1 hover:underline shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            Cek di OpenStreetMap
          </a>
        )}
      </div>
    </div>
  );
}
