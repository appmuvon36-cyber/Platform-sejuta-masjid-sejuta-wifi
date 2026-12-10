import type { MosqueDetail, PostDetail, PostKind, PostSummary, PublicArticleView } from '@sejuta/api-client';

/**
 * Server-side reads of public API endpoints (server components, sitemap,
 * llms.txt). Calls the API service directly over API_ORIGIN; the browser path
 * through the /api/v1 rewrite is not available on the server.
 */
function apiUrl(path: string): string {
  const origin = process.env.API_ORIGIN;
  if (!origin) throw new Error('API_ORIGIN is required for server-side API reads.');
  return `${new URL(origin).origin}/api/v1${path}`;
}

export type ServerRead<T> = { status: 'ok'; data: T } | { status: 'missing' } | { status: 'unavailable' };

async function read<T>(path: string): Promise<ServerRead<T>> {
  try {
    const response = await fetch(apiUrl(path), {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    });
    if (response.status === 404) return { status: 'missing' };
    if (!response.ok) return { status: 'unavailable' };
    const payload = (await response.json()) as { data: T };
    return { status: 'ok', data: payload.data };
  } catch {
    return { status: 'unavailable' };
  }
}

export function readPublishedPost(slug: string): Promise<ServerRead<PostDetail>> {
  return read<PostDetail>(`/public/posts/${encodeURIComponent(slug)}`);
}

export function readPublicMosque(slug: string): Promise<ServerRead<MosqueDetail>> {
  return read<MosqueDetail>(`/public/mosques/${encodeURIComponent(slug)}`);
}

/** Published FAQ entries for every audience (GET /public/help/articles?kind=faq). */
export function readPublishedFaqs(): Promise<ServerRead<PublicArticleView[]>> {
  return read<PublicArticleView[]>('/public/help/articles?kind=faq');
}

/** Every published post of one kind, newest first (bounded to keep the sitemap fast). */
export async function readPublishedPosts(kind: PostKind, maxPages = 10): Promise<PostSummary[]> {
  const items: PostSummary[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({ kind, limit: '50' });
    if (cursor) params.set('cursor', cursor);
    const result = await readPage<PostSummary>(`/public/posts?${params.toString()}`);
    if (!result) break;
    items.push(...result.items);
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  return items;
}

/** Slugs of every public mosque profile (bounded). */
export async function readPublicMosqueSlugs(maxPages = 20): Promise<string[]> {
  const slugs: string[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({ limit: '100' });
    if (cursor) params.set('cursor', cursor);
    const result = await readPage<{ slug: string }>(`/public/mosques?${params.toString()}`);
    if (!result) break;
    slugs.push(...result.items.map((m) => m.slug));
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  return slugs;
}

async function readPage<T>(path: string): Promise<{ items: T[]; nextCursor: string | null } | null> {
  try {
    const response = await fetch(apiUrl(path), {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data: T[]; meta?: { pagination?: { next_cursor?: string | null } } };
    return { items: payload.data ?? [], nextCursor: payload.meta?.pagination?.next_cursor ?? null };
  } catch {
    return null;
  }
}
