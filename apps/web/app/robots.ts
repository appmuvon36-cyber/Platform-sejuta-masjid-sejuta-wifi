import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

/** Portals, account and transactional pages stay out of search indexes. */
const PRIVATE_PATHS = [
  '/api/',
  '/admin',
  '/mosque',
  '/campaign',
  '/partner',
  '/sponsor',
  '/finance',
  '/geo',
  '/support',
  '/akun',
  '/pengaturan',
  '/lupa-sandi',
  '/atur-ulang-sandi',
  '/konfirmasi',
  '/notifikasi',
  '/tracking',
  '/pencarian',
];

export default function robots(): MetadataRoute.Robots {
  const sitemap = absoluteUrl('/sitemap.xml');
  return {
    rules: [{ userAgent: '*', allow: ['/', '/mosque/register'], disallow: PRIVATE_PATHS }],
    ...(sitemap ? { sitemap, host: absoluteUrl('/') ?? undefined } : {}),
  };
}
