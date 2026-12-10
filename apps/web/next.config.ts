import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/** Origin of the FastAPI service; /api/v1/* is proxied there so session cookies stay first-party. */
function apiOrigin(): string {
  const raw = process.env.API_ORIGIN;
  if (!raw) {
    throw new Error('API_ORIGIN is required (e.g. http://api.railway.internal:8000 or http://localhost:8000).');
  }
  const url = new URL(raw);
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  // Railway private networking (*.railway.internal) is an encrypted WireGuard mesh
  // that only the project's own services can reach, so plain http is allowed there.
  const privateNetwork = url.hostname.endsWith('.railway.internal');
  if (url.protocol !== 'https:' && !((local || privateNetwork) && url.protocol === 'http:')) {
    throw new Error('API_ORIGIN must use https (http is allowed only for localhost and *.railway.internal).');
  }
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('API_ORIGIN must be a bare origin without path, query or credentials.');
  }
  return url.origin;
}

const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
];

export default function createNextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: false,
    },
    poweredByHeader: false,
    images: {
      unoptimized: false,
    },
    async headers() {
      // Public images and icons keep their names when replaced, so browsers and the
      // Cloudflare edge revalidate weekly instead of caching them forever.
      const assetCache = [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }];
      return [
        { source: '/:path*', headers: SECURITY_HEADERS },
        { source: '/images/:path*', headers: assetCache },
        { source: '/:file(logo-icon.png|logo-full.webp|apple-touch-icon.png|pwa-192x192.png|pwa-512x512.png|pwa-maskable-512x512.png)', headers: assetCache },
      ];
    },
    async rewrites() {
      return [{ source: '/api/v1/:path*', destination: `${apiOrigin()}/api/v1/:path*` }];
    },
    output: 'standalone',
    outputFileTracingRoot: path.join(__dirname, '../..'),
    transpilePackages: ['motion', '@sejuta/api-client', '@sejuta/ui', '@sejuta/schemas', '@sejuta/design-tokens'],
    webpack: (config, { dev }) => {
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
      return config;
    },
  };
}
