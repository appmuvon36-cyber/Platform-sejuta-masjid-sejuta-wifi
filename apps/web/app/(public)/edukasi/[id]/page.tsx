'use client';

import { RichText } from '@/components/content/RichText';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { PublicShell } from '@/components/portal/PublicShell';
import { HELP_TOPIC_LABELS } from '@/lib/api/contentLabels';
import { formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { ApiError, getHelpArticle } from '@sejuta/api-client';
import { ArrowLeft, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { use } from 'react';

export default function EdukasiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const guide = useResource((signal) => getHelpArticle(id, signal), [id]);
  const missing = guide.error instanceof ApiError && guide.error.status === 404;

  return (
    <PublicShell title="Panduan" showBack backHref="/edukasi">
      <article className="max-w-3xl mx-auto space-y-5">
        <Link
          href="/edukasi"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Semua Panduan
        </Link>
        {missing ? (
          <EmptyPanel title="Panduan tidak ditemukan atau belum diterbitkan." />
        ) : guide.error ? (
          <ApiErrorPanel error={guide.error} onRetry={guide.reload} />
        ) : !guide.data ? (
          <LoadingPanel label="Memuat panduan..." />
        ) : (
          <>
            <section className="rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#15803D] text-white p-5 sm:p-6 space-y-2 shadow-md">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
                {HELP_TOPIC_LABELS[guide.data.topic]}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold">{guide.data.title}</h1>
              {guide.data.summary && <p className="text-xs sm:text-sm text-slate-200">{guide.data.summary}</p>}
              <p className="text-[11px] text-slate-300">Diterbitkan {formatDate(guide.data.published_at)}</p>
            </section>
            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 shadow-xs">
              <RichText body={guide.data.body} />
            </section>
          </>
        )}
      </article>
    </PublicShell>
  );
}
