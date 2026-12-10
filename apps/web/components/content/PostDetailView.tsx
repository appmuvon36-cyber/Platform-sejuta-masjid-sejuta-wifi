'use client';

import { PostCover } from '@/components/content/PostCard';
import { RichText } from '@/components/content/RichText';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { POST_CATEGORY_LABELS, postHref } from '@/lib/api/contentLabels';
import { formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { filterProgramArticles, findProgramArticle } from '@/lib/content/programArticles';
import { useApp } from '@/lib/store/AppContext';
import { ApiError, getPost, listPosts, type PostDetail, type PostKind } from '@sejuta/api-client';
import { ArrowLeft, ArrowRight, Calendar, Check, Clock, Share2, User } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

/**
 * One published post with share action, call to action and related posts. A
 * slug the database does not serve falls back to the program article library.
 * `initial` is the post the server already resolved (rendered into the HTML
 * for search engines); the browser then skips the duplicate read.
 */
export function PostDetailView({ slug, kind, initial }: { slug: string; kind: PostKind; initial?: PostDetail }) {
  const { showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const post = useResource((signal) => getPost(slug, signal), [slug], !initial);
  const libraryItem = kind === 'article' && post.error ? findProgramArticle(slug) : undefined;
  const item = initial ?? post.data ?? libraryItem;
  const category = item?.category;
  const related = useResource(
    (signal) => listPosts({ kind, category, limit: 4 }, signal),
    [kind, category],
    Boolean(category),
  );
  const backHref = kind === 'news' ? '/berita' : '/artikel';
  const backLabel = kind === 'news' ? 'Semua Berita' : 'Semua Artikel';

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      showToast('Tautan berhasil disalin.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Tautan gagal disalin. Salin dari bilah alamat browser.');
    }
  };

  if (!initial && post.error && !libraryItem) {
    const missing = post.error instanceof ApiError && post.error.status === 404;
    return missing ? (
      <EmptyPanel title="Tulisan tidak ditemukan atau belum diterbitkan.">
        <Link href={backHref} className="inline-block text-xs font-bold text-[#1769C2] hover:underline">
          {backLabel}
        </Link>
      </EmptyPanel>
    ) : (
      <ApiErrorPanel error={post.error} onRetry={post.reload} />
    );
  }
  if (!item) return <LoadingPanel label="Memuat tulisan..." />;

  const relatedItems = related.data?.items ?? [];
  const relatedSlugs = new Set(relatedItems.map((p) => p.slug));
  const libraryRelated =
    kind === 'article' ? filterProgramArticles({ category: item.category }).filter((p) => !relatedSlugs.has(p.slug)) : [];
  const others = [...relatedItems, ...libraryRelated].filter((p) => p.slug !== item.slug).slice(0, 3);

  return (
    <article className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {backLabel}
          </Link>
          <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-300 text-xs font-bold">
            {POST_CATEGORY_LABELS[item.category]}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white leading-tight">{item.title}</h1>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6474] dark:text-slate-300 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <User className="w-3.5 h-3.5 text-[#1769C2]" />
              {item.author_name}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#15803D]" />
              {formatDate(item.published_at)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#B45309]" />
              {item.reading_minutes} menit baca
            </span>
          </div>
          <button
            type="button"
            onClick={() => void share()}
            className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? 'Tautan Disalin' : 'Bagikan'}
          </button>
        </div>
      </div>

      {item.cover_url && (
        <div className="rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-sm">
          <PostCover post={item} priority className="w-full h-56 sm:h-80 object-cover" />
        </div>
      )}

      <p className="text-base sm:text-lg font-semibold text-[#102F60] dark:text-slate-100 leading-relaxed bg-[#EBF5FB] dark:bg-[#142646] border-l-4 border-[#15803D] rounded-r-2xl p-4 sm:p-5">
        {item.excerpt}
      </p>

      <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 shadow-xs">
        <RichText body={item.body} />
      </section>

      <section className="rounded-3xl bg-gradient-to-r from-[#102F60] to-[#15803D] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-extrabold">Dukung Masjid Sekitar Anda Terhubung WiFi</h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            Daftarkan minat internet rumah Anda pada kampanye masjid terdekat agar masjid mencapai targetnya.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href="/kampanye"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#102F60] text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            Lihat Kampanye
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/direktori"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-bold inline-flex items-center"
          >
            Direktori Masjid
          </Link>
        </div>
      </section>

      {others.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">Tulisan Terkait</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {others.map((rel) => (
              <Link
                key={rel.slug}
                href={postHref(rel.kind, rel.slug)}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 space-y-2 hover:border-[#15803D] transition"
              >
                <PostCover post={rel} className="w-full h-24 rounded-xl object-cover" />
                <p className="text-xs font-bold text-[#102F60] dark:text-white line-clamp-2">{rel.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
