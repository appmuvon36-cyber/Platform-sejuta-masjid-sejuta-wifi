import { MAP_TILE_ORIGIN } from '@/lib/maps/geo';

/**
 * Content Security Policy for the web app (SECURITY.md, Arsitektur §10.4).
 *
 * Scripts run only with the per-request nonce ('strict-dynamic' lets those
 * trusted scripts load their chunks); no inline event handlers, no eval in
 * production, no plugins, no framing. Styles allow inline attributes because
 * the animation library writes style attributes at runtime.
 */
export function buildContentSecurityPolicy(nonce: string, isDev: boolean): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      // Published images from the Supabase Storage public-media bucket.
      'https://*.supabase.co',
    ],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      // Map style, vector tiles, sprites and glyphs (lib/maps/geo.ts MAP_TILE_ORIGIN).
      MAP_TILE_ORIGIN,
      ...(isDev ? ['ws:'] : []),
    ],
    'frame-src': ["'none'"],
    'worker-src': ["'self'", 'blob:'],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`);
  if (!isDev) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}
