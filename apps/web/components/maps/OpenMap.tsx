'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import { INDONESIA_CENTER, MAP_STYLE_URL, NATIONAL_ZOOM, roundCoord, type LatLngPoint } from '@/lib/maps/geo';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface OpenMapMarker {
  id: string;
  point: LatLngPoint;
  color: string;
  title: string;
  draggable?: boolean;
}

/** Where the camera goes; a new value (by content) moves the camera. */
export type OpenMapView = { center: LatLngPoint; zoom: number } | { bounds: LatLngPoint[]; maxZoom: number };

type MapLibreModule = typeof import('maplibre-gl');

let libraryPromise: Promise<MapLibreModule> | null = null;

/** Loads MapLibre once, in the browser only, with its worker served from this origin. */
function loadMapLibre(): Promise<MapLibreModule> {
  if (!libraryPromise) {
    libraryPromise = import('maplibre-gl').then((lib) => {
      lib.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());
      return lib;
    });
    libraryPromise.catch(() => {
      libraryPromise = null;
    });
  }
  return libraryPromise;
}

function viewKey(view: OpenMapView): string {
  return JSON.stringify(view);
}

function applyView(map: MapLibreMap, lib: MapLibreModule, view: OpenMapView, animate: boolean) {
  if ('center' in view) {
    const options = { center: [view.center.lng, view.center.lat] as [number, number], zoom: view.zoom };
    if (animate) map.flyTo({ ...options, speed: 1.6 });
    else map.jumpTo(options);
    return;
  }
  if (view.bounds.length === 0) return;
  if (view.bounds.length === 1) {
    const [only] = view.bounds;
    applyView(map, lib, { center: only, zoom: view.maxZoom }, animate);
    return;
  }
  const bounds = new lib.LngLatBounds();
  view.bounds.forEach((p) => bounds.extend([p.lng, p.lat]));
  map.fitBounds(bounds, { padding: 64, maxZoom: view.maxZoom, animate });
}

/**
 * Interactive map on OpenStreetMap data (MapLibre GL JS + OpenFreeMap tiles).
 * The parent owns all state: markers, camera and the handlers for taps and drags.
 */
export function OpenMap({
  view,
  markers,
  onMapClick,
  onMarkerClick,
  onMarkerDragEnd,
  className = '',
  ariaLabel,
}: {
  view: OpenMapView;
  markers: OpenMapMarker[];
  onMapClick?: (point: LatLngPoint) => void;
  onMarkerClick?: (id: string) => void;
  onMarkerDragEnd?: (id: string, point: LatLngPoint) => void;
  className?: string;
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<MapLibreModule | null>(null);
  const markerRefs = useRef(new Map<string, { marker: Marker; color: string; draggable: boolean }>());
  const handlers = useRef({ onMapClick, onMarkerClick, onMarkerDragEnd });
  const initialView = useRef(view);
  const appliedViewKey = useRef(viewKey(view));
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handlers.current = { onMapClick, onMarkerClick, onMarkerDragEnd };
  });

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    const markerStore = markerRefs.current;

    loadMapLibre()
      .then((lib) => {
        if (cancelled || !containerRef.current) return;
        libRef.current = lib;
        map = new lib.Map({
          container: containerRef.current,
          style: MAP_STYLE_URL,
          center: [INDONESIA_CENTER.lng, INDONESIA_CENTER.lat],
          zoom: NATIONAL_ZOOM,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new lib.NavigationControl({ showCompass: false }), 'bottom-right');
        applyView(map, lib, initialView.current, false);

        let styleLoaded = false;
        map.on('load', () => {
          styleLoaded = true;
        });
        map.on('error', () => {
          // Only a style that never loads makes the map unusable; a single
          // missing tile is retried by MapLibre and needs no message.
          if (!styleLoaded && !cancelled) setFailed(true);
        });
        map.on('click', (event) => {
          handlers.current.onMapClick?.({ lat: roundCoord(event.lngLat.lat), lng: roundCoord(event.lngLat.lng) });
        });

        mapRef.current = map;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      markerStore.forEach(({ marker }) => marker.remove());
      markerStore.clear();
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // Keep the map's markers in step with the markers prop.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;
    const store = markerRefs.current;
    const wanted = new Set(markers.map((m) => m.id));

    store.forEach((entry, id) => {
      if (!wanted.has(id)) {
        entry.marker.remove();
        store.delete(id);
      }
    });

    markers.forEach((m) => {
      const draggable = Boolean(m.draggable);
      const existing = store.get(m.id);
      if (existing && existing.color === m.color && existing.draggable === draggable) {
        existing.marker.setLngLat([m.point.lng, m.point.lat]);
        existing.marker.getElement().title = m.title;
        existing.marker.getElement().setAttribute('aria-label', m.title);
        return;
      }
      existing?.marker.remove();

      const marker = new lib.Marker({ color: m.color, draggable }).setLngLat([m.point.lng, m.point.lat]).addTo(map);
      const element = marker.getElement();
      element.title = m.title;
      element.setAttribute('aria-label', m.title);
      element.style.cursor = draggable ? 'grab' : 'pointer';
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        handlers.current.onMarkerClick?.(m.id);
      });
      if (draggable) {
        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          handlers.current.onMarkerDragEnd?.(m.id, { lat: roundCoord(pos.lat), lng: roundCoord(pos.lng) });
        });
      }
      store.set(m.id, { marker, color: m.color, draggable });
    });
  }, [ready, markers]);

  // Move the camera when the view prop changes by content.
  const key = viewKey(view);
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib || appliedViewKey.current === key) return;
    appliedViewKey.current = key;
    applyView(map, lib, JSON.parse(key) as OpenMapView, true);
  }, [ready, key]);

  return (
    <div className={`relative ${className}`}>
      <div ref={containerRef} role="region" aria-label={ariaLabel} className="w-full h-full" />
      {!ready && !failed && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs font-semibold text-[#5B6474] dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin" />
          Memuat peta...
        </div>
      )}
      {failed && (
        <div
          role="alert"
          className="absolute inset-x-3 top-3 rounded-xl bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>Peta belum bisa dimuat. Periksa koneksi internet Anda lalu muat ulang halaman.</span>
        </div>
      )}
    </div>
  );
}
