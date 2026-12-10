/**
 * Official public origin of the platform (SITE_ORIGIN, server-only, read at
 * runtime). When set, pages requested on a Railway-generated host are
 * redirected there and metadata URLs resolve against it. Unset (local
 * development) leaves every host serving pages directly.
 */
export function siteOrigin(): URL | null {
  const raw = process.env.SITE_ORIGIN?.trim();
  if (!raw) return null;
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username) {
    throw new Error('SITE_ORIGIN must be a bare https origin, e.g. https://sejutamasjidsejutawifi.web.id');
  }
  return url;
}

const RAILWAY_GENERATED_HOST = /\.up\.railway\.app$/i;

/** Where a page request on a Railway-generated host should go, or null to serve it. */
export function canonicalRedirect(host: string | null, pathAndQuery: string, origin: URL | null): URL | null {
  if (!origin || !host) return null;
  const hostname = host.split(':')[0].toLowerCase();
  if (hostname === origin.hostname || !RAILWAY_GENERATED_HOST.test(hostname)) return null;
  return new URL(pathAndQuery, origin);
}
