import { GEOCODE_QUERY_MAX, GEOCODE_QUERY_MIN, type PlaceResult } from '@/lib/maps/geocode';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Place search proxy (ADR 0007). The browser never calls the geocoder
 * directly: this route identifies the platform with its own User-Agent, keeps
 * the whole site under one request per second, caches answers, and hides the
 * visitor's IP address from the geocoder. GEOCODER_SEARCH_URL switches to any
 * Nominatim-compatible /search endpoint without a code change.
 * Policy: https://operations.osmfoundation.org/policies/nominatim/
 */

export const dynamic = 'force-dynamic';

const SEARCH_URL = process.env.GEOCODER_SEARCH_URL || 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'SejutaMasjidSejutaWifi-Web/1.0 (place search for mosque and house pins)';
const MIN_INTERVAL_MS = 1100;
const MAX_WAITING = 8;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 500;
const UPSTREAM_TIMEOUT_MS = 8000;

const cache = new Map<string, { at: number; results: PlaceResult[] }>();
let nextSlot = 0;
let waiting = 0;

function cacheGet(key: string): PlaceResult[] | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  // Re-insert so the Map's insertion order works as a least-recently-used list.
  cache.delete(key);
  cache.set(key, hit);
  return hit.results;
}

function cacheSet(key: string, results: PlaceResult[]) {
  cache.set(key, { at: Date.now(), results });
  while (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/** Waits for this process's next free one-second slot. */
async function takeSlot() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + MIN_INTERVAL_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
}

function json(body: unknown, status = 200, cacheSeconds = 0) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': cacheSeconds > 0 ? `private, max-age=${cacheSeconds}` : 'no-store' },
  });
}

export async function GET(req: NextRequest) {
  const query = (req.nextUrl.searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim();
  if (query.length < GEOCODE_QUERY_MIN || query.length > GEOCODE_QUERY_MAX) {
    return json({ error: `Ketik ${GEOCODE_QUERY_MIN}–${GEOCODE_QUERY_MAX} karakter nama tempat atau jalan.` }, 400);
  }

  const key = query.toLowerCase();
  const cached = cacheGet(key);
  if (cached) return json({ results: cached }, 200, 3600);

  if (waiting >= MAX_WAITING) {
    return json({ error: 'Pencarian lokasi sedang ramai. Coba lagi beberapa detik lagi.' }, 429);
  }

  waiting += 1;
  try {
    await takeSlot();
    const url = new URL(SEARCH_URL);
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('countrycodes', 'id');
    url.searchParams.set('limit', '5');
    url.searchParams.set('accept-language', 'id');

    const upstream = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!upstream.ok) {
      console.error(`geocode: upstream answered ${upstream.status}`);
      return json({ error: 'Layanan pencarian lokasi sedang tidak tersedia. Tandai titik langsung pada peta.' }, 502);
    }

    const rows = (await upstream.json()) as Array<{ display_name?: unknown; lat?: unknown; lon?: unknown }>;
    const results: PlaceResult[] = (Array.isArray(rows) ? rows : [])
      .map((row) => ({
        name: typeof row.display_name === 'string' ? row.display_name : '',
        point: { lat: Number(row.lat), lng: Number(row.lon) },
      }))
      .filter(
        (r) =>
          r.name !== '' &&
          Number.isFinite(r.point.lat) &&
          Number.isFinite(r.point.lng) &&
          Math.abs(r.point.lat) <= 90 &&
          Math.abs(r.point.lng) <= 180,
      );

    cacheSet(key, results);
    return json({ results }, 200, 3600);
  } catch (err) {
    console.error('geocode: upstream request failed', err instanceof Error ? err.name : 'unknown');
    return json({ error: 'Layanan pencarian lokasi sedang tidak tersedia. Tandai titik langsung pada peta.' }, 502);
  } finally {
    waiting -= 1;
  }
}
