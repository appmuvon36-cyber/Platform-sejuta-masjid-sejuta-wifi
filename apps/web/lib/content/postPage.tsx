import { POST_CATEGORY_LABELS, POST_KIND_LABELS, postHref } from '@/lib/api/contentLabels';
import { findProgramArticle } from '@/lib/content/programArticles';
import { readPublishedPost } from '@/lib/content/serverApi';
import { DEFAULT_OG_IMAGE, ORGANIZATION_LOGO, SITE_NAME, absoluteUrl, jsonLd } from '@/lib/seo/site';
import type { PostDetail, PostKind } from '@sejuta/api-client';
import type { Metadata } from 'next';
import { cache } from 'react';

export type ResolvedPost =
  | { status: 'found'; post: PostDetail }
  | { status: 'missing' }
  /** The API could not answer; the page falls back to loading in the browser. */
  | { status: 'unavailable' };

/**
 * A published post for server rendering: the database copy wins, the program
 * article library answers for slugs the database does not hold (same rule as
 * the client view). Cached per request so metadata and page share one read.
 */
export const resolvePost = cache(async (kind: PostKind, slug: string): Promise<ResolvedPost> => {
  const library = kind === 'article' ? findProgramArticle(slug) : undefined;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
    return library ? { status: 'found', post: library } : { status: 'missing' };
  }
  const read = await readPublishedPost(slug);
  if (read.status === 'ok' && read.data.kind === kind) return { status: 'found', post: read.data };
  if (library) return { status: 'found', post: library };
  return read.status === 'unavailable' ? { status: 'unavailable' } : { status: 'missing' };
});

/** First paragraphs of the body as plain text, for word counts. */
function plainText(body: string): string {
  return body.replace(/^##\s+/gm, '').replace(/^-\s+/gm, '').replace(/\s+/g, ' ').trim();
}

export function postMetadata(resolved: ResolvedPost, kind: PostKind, slug: string): Metadata {
  const path = postHref(kind, slug);
  if (resolved.status !== 'found') {
    return {
      title: POST_KIND_LABELS[kind],
      alternates: { canonical: path },
      ...(resolved.status === 'missing' ? { robots: { index: false, follow: true } } : {}),
    };
  }
  const { post } = resolved;
  const image = post.cover_url ?? DEFAULT_OG_IMAGE.url;
  return {
    title: post.title,
    description: post.excerpt,
    keywords: [POST_CATEGORY_LABELS[post.category], 'WiFi masjid', SITE_NAME],
    authors: [{ name: post.author_name }],
    alternates: { canonical: path },
    openGraph: {
      type: 'article',
      url: path,
      title: post.title,
      description: post.excerpt,
      publishedTime: post.published_at,
      authors: [post.author_name],
      section: POST_CATEGORY_LABELS[post.category],
      images: [{ url: image, alt: post.title }],
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.excerpt, images: [image] },
  };
}

/** Article and breadcrumb structured data for one post. */
export function PostStructuredData({ post }: { post: PostDetail }) {
  const url = absoluteUrl(postHref(post.kind, post.slug));
  const home = absoluteUrl('/');
  const listPath = post.kind === 'news' ? '/berita' : '/artikel';
  if (!url || !home) return null;
  const text = plainText(post.body);
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': post.kind === 'news' ? 'NewsArticle' : 'BlogPosting',
        '@id': `${url}#article`,
        headline: post.title,
        description: post.excerpt,
        image: [absoluteUrl(post.cover_url ?? DEFAULT_OG_IMAGE.url)],
        datePublished: post.published_at,
        dateModified: post.published_at,
        inLanguage: 'id-ID',
        articleSection: POST_CATEGORY_LABELS[post.category],
        wordCount: text.split(' ').length,
        timeRequired: `PT${post.reading_minutes}M`,
        author: { '@type': 'Organization', name: post.author_name, url: home },
        publisher: {
          '@type': 'Organization',
          '@id': `${home}#organization`,
          name: SITE_NAME,
          logo: { '@type': 'ImageObject', url: absoluteUrl(ORGANIZATION_LOGO) },
        },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        isPartOf: { '@id': `${home}#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: home },
          { '@type': 'ListItem', position: 2, name: POST_KIND_LABELS[post.kind], item: absoluteUrl(listPath) },
          { '@type': 'ListItem', position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}
