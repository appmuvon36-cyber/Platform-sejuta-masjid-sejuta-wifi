import { POST_CATEGORY_LABELS, postHref } from '@/lib/api/contentLabels';
import { formatDate } from '@/lib/api/labels';
import type { PostSummary } from '@sejuta/api-client';
import { BookOpen, Clock, Newspaper } from 'lucide-react';
import Link from 'next/link';

/**
 * Cover image. `priority` marks the page's main image (largest contentful
 * paint): loaded eagerly at high priority and described for image search;
 * card covers stay lazy and decorative next to their visible title.
 */
export function PostCover({ post, className, priority = false }: { post: PostSummary; className: string; priority?: boolean }) {
  if (post.cover_url) {
    return priority ? (
      // eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is
      <img src={post.cover_url} alt={post.title} fetchPriority="high" decoding="async" className={className} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is
      <img src={post.cover_url} alt="" loading="lazy" decoding="async" className={className} />
    );
  }
  const Icon = post.kind === 'news' ? Newspaper : BookOpen;
  return (
    <div className={`${className} bg-gradient-to-br from-[#102F60] to-[#15803D] flex items-center justify-center`}>
      <Icon className="w-10 h-10 text-white/70" />
    </div>
  );
}

export function PostCard({ post }: { post: PostSummary }) {
  return (
    <Link
      href={postHref(post.kind, post.slug)}
      className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden flex flex-col shadow-xs hover:border-[#15803D] transition group"
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <PostCover post={post} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold gap-2">
            <span className="text-[#15803D] dark:text-emerald-400 truncate">{POST_CATEGORY_LABELS[post.category]}</span>
            <span className="text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1 tabular-nums shrink-0">
              <Clock className="w-3 h-3" />
              {post.reading_minutes} mnt
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-extrabold text-[#102F60] dark:text-white leading-snug group-hover:text-[#15803D] dark:group-hover:text-emerald-400 transition">
            {post.title}
          </h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-3 leading-relaxed">{post.excerpt}</p>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] text-[11px] text-[#5B6474] dark:text-slate-400">
          <span>{formatDate(post.published_at)}</span>
          <span className="truncate ml-2">{post.author_name}</span>
        </div>
      </div>
    </Link>
  );
}
