'use client';

import { PostCard } from '@/components/content/PostCard';
import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import { POST_CATEGORY_LABELS } from '@/lib/api/contentLabels';
import { useDebounced } from '@/lib/api/useDebounced';
import { usePagedList } from '@/lib/api/usePagedList';
import { filterProgramArticles } from '@/lib/content/programArticles';
import { listPosts, type PostCategory, type PostKind, type PostSummary } from '@sejuta/api-client';
import { Search, Sparkles } from 'lucide-react';
import { useState } from 'react';

const CATEGORIES = Object.keys(POST_CATEGORY_LABELS) as PostCategory[];

/**
 * Published posts of one kind with category filter, search and paging. The
 * article listing also shows the program article library after the last page
 * of database articles; a database post with the same slug replaces it.
 */
export function PostListing({
  kind,
  badge,
  title,
  description,
  searchPlaceholder,
}: {
  kind: PostKind;
  badge: string;
  title: string;
  description: string;
  searchPlaceholder: string;
}) {
  const [category, setCategory] = useState<PostCategory | null>(null);
  const [input, setInput] = useState('');
  const [version, setVersion] = useState(0);
  const q = useDebounced(input.trim(), 350);
  const query = q.length >= 2 ? q : undefined;
  const list = usePagedList<PostSummary>(
    (cursor, signal) => listPosts({ kind, category: category ?? undefined, q: query, cursor }, signal),
    [kind, category, query, version],
  );
  const apiSlugs = new Set(list.items.map((p) => p.slug));
  const library =
    kind === 'article' && !list.hasMore
      ? filterProgramArticles({ category, q: query }).filter((p) => !apiSlugs.has(p.slug))
      : [];
  const posts: PostSummary[] = [...list.items, ...library];

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#15803D] text-white p-5 sm:p-7 space-y-3 shadow-md">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
          {badge}
        </span>
        <h1 className="text-xl sm:text-3xl font-extrabold leading-tight">{title}</h1>
        <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">{description}</p>
      </section>

      <section className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            maxLength={80}
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {[null, ...CATEGORIES].map((cat) => (
            <button
              key={cat ?? 'all'}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border transition ${
                category === cat
                  ? 'bg-[#102F60] text-white border-[#102F60]'
                  : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300 hover:border-[#1769C2]'
              }`}
            >
              {cat ? POST_CATEGORY_LABELS[cat] : 'Semua'}
            </button>
          ))}
        </div>
      </section>

      {posts.length === 0 && list.error ? (
        <ApiErrorPanel error={list.error} onRetry={() => setVersion((v) => v + 1)} />
      ) : posts.length === 0 && list.loading ? (
        <LoadingPanel label="Memuat tulisan..." />
      ) : posts.length === 0 ? (
        <EmptyPanel title={query || category ? 'Tidak ada tulisan yang cocok.' : 'Belum ada tulisan yang diterbitkan.'} />
      ) : (
        <>
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {posts.map((post) => (
              <PostCard key={post.slug} post={post} />
            ))}
          </section>
          {list.error ? <ApiErrorPanel error={list.error} onRetry={() => setVersion((v) => v + 1)} /> : null}
          {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}
        </>
      )}
    </div>
  );
}
