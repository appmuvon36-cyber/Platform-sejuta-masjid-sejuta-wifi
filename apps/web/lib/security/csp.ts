/**
 * Content Security Policy for the web app (SECURITY.md, Arsitektur §10.4).
 *
 * Scripts run only with the per-request nonce ('strict-dynamic' lets those
 * trusted scripts load Google Maps); no inline event handlers, no eval in
 * production, no plugins, no framing. Styles allow inline attributes because
 * the animation library writes style attributes at runtime.
 */
export function buildContentSecurityPolicy(nonce: string, isDev: boolean): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      'https://maps.gstatic.com',
      'https://maps.googleapis.com',
      'https://*.googleusercontent.com',
      'https://*.ggpht.com',
      // Published images from the Supabase Storage public-media bucket.
      'https://*.supabase.co',
    ],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'connect-src': [
      "'self'",
      'https://maps.googleapis.com',
      'https://*.googleapis.com',
      'https://*.firebaseapp.com',
      ...(isDev ? ['ws:'] : []),
    ],
    'frame-src': ['https://*.firebaseapp.com', 'https://accounts.google.com', 'https://apis.google.com'],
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
