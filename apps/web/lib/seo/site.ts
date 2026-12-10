import { siteOrigin } from '@/lib/security/siteOrigin';

export const SITE_NAME = 'Sejuta Masjid, Sejuta WiFi';
export const SITE_DESCRIPTION =
  'Platform gotong royong digital umat: warga mendaftarkan minat WiFi rumah berbayar agar masjid di sekitarnya mendapat Free WiFi 12 bulan. Dari Umat, Untuk Umat.';
export const SITE_KEYWORDS = [
  'Sejuta Masjid Sejuta WiFi',
  'WiFi masjid',
  'internet masjid',
  'free WiFi masjid',
  'gotong royong digital',
  'internet rumah',
  'DKM digital',
  'masjid digital Indonesia',
];
export const DEFAULT_OG_IMAGE = { url: '/images/hero_mosque_bogor.jpg', width: 1376, height: 768 };
export const ORGANIZATION_LOGO = '/pwa-512x512.png';

/** Absolute URL on the official origin, or null when SITE_ORIGIN is not configured. */
export function absoluteUrl(path: string): string | null {
  const origin = siteOrigin();
  return origin ? new URL(path, origin).toString() : null;
}

/** Serialise structured data for a JSON-LD script without letting it close the tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
