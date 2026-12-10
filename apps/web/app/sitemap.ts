import type { MetadataRoute } from 'next';
import { postHref } from '@/lib/api/contentLabels';
import { PROGRAM_ARTICLES } from '@/lib/content/programArticles';
import { readPublicMosqueSlugs, readPublishedPosts } from '@/lib/content/serverApi';
import { PUBLIC_PAGES } from '@/lib/seo/publicPages';
import { absoluteUrl } from '@/lib/seo/site';

// Built per request so published posts and mosque profiles appear without a redeploy.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!absoluteUrl('/')) return [];
  const url = (path: string) => absoluteUrl(path) as string;

  const [articles, news, mosques] = await Promise.all([
    readPublishedPosts('article'),
    readPublishedPosts('news'),
    readPublicMosqueSlugs(),
  ]);
  const databaseSlugs = new Set(articles.map((p) => p.slug));
  const library = PROGRAM_ARTICLES.filter((p) => !databaseSlugs.has(p.slug));

  return [
    ...PUBLIC_PAGES.map((page) => ({
      url: url(page.path),
      changeFrequency: 'weekly' as const,
      priority: page.priority,
    })),
    ...[...articles, ...news, ...library].map((post) => ({
      url: url(postHref(post.kind, post.slug)),
      lastModified: new Date(post.published_at),
      changeFrequency: 'monthly' as const,
      priority: post.kind === 'article' ? 0.7 : 0.6,
      ...(post.cover_url ? { images: [url(post.cover_url)] } : {}),
    })),
    ...mosques.map((slug) => ({
      url: url(`/masjid/${encodeURIComponent(slug)}`),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];
}
