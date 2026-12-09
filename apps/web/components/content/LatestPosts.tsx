'use client';

import { PostCover } from '@/components/content/PostCard';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { POST_KIND_LABELS, postHref } from '@/lib/api/contentLabels';
import { formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { PROGRAM_ARTICLES } from '@/lib/content/programArticles';
import { listPosts, type PostSummary } from '@sejuta/api-client';
import Link from 'next/link';

/** The newest published news and articles, with the program article library, for the home page. */
export function LatestPosts({ limit = 3 }: { limit?: number }) {
  const posts = useResource((signal) => listPosts({ limit }, signal), [limit]);
  if (!posts.data && !posts.error) return <LoadingPanel label="Memuat tulisan terbaru..." />;
  const fromApi = posts.data?.items ?? [];
  const apiSlugs = new Set(fromApi.map((p) => p.slug));
  const items: PostSummary[] = [...fromApi, ...PROGRAM_ARTICLES.filter((p) => !apiSlugs.has(p.slug))]
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
    .slice(0, limit);
  if (items.length === 0) return <EmptyPanel title="Belum ada berita atau artikel yang diterbitkan." />;
  return (
    <div className="space-y-3">
      {posts.error ? <ApiErrorPanel error={posts.error} onRetry={posts.reload} /> : null}
      {items.map((post) => (
        <Link
          key={post.slug}
          href={postHref(post.kind, post.slug)}
          className="flex items-center gap-3 p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] transition"
        >
          <PostCover post={post} className="w-20 h-14 rounded-lg object-cover shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
              {POST_KIND_LABELS[post.kind]} • {formatDate(post.published_at)}
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white line-clamp-2">{post.title}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
