import type { LatLngPoint } from './geo';

export interface PlaceResult {
  name: string;
  point: LatLngPoint;
}

/** Shortest and longest search text accepted by /api/geocode. */
export const GEOCODE_QUERY_MIN = 3;
export const GEOCODE_QUERY_MAX = 120;

/**
 * Place search through the web server's /api/geocode proxy (OpenStreetMap
 * Nominatim behind it). Call it only on an explicit user action, never while
 * typing: the geocoder forbids autocomplete.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  const data = (await res.json().catch(() => null)) as { results?: PlaceResult[]; error?: string } | null;
  if (!res.ok || !data?.results) {
    throw new Error(data?.error || 'Pencarian lokasi gagal. Coba lagi beberapa saat lagi.');
  }
  return data.results;
}
