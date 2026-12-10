'use client';

import { RichText } from '@/components/content/RichText';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { HELP_TOPIC_LABELS } from '@/lib/api/contentLabels';
import { useResource } from '@/lib/api/useResource';
import { listHelpArticles, type ArticleAudience, type ArticleTopic, type PublicArticleView } from '@sejuta/api-client';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

/**
 * Published FAQ entries (GET /public/help/articles?kind=faq) as an accordion.
 * `initial` is the list the server already read for the same filter; answers
 * are then in the HTML (closed entries stay hidden) and no request repeats.
 */
export function FaqList({
  audience,
  limit,
  showTopics = true,
  initial,
}: {
  audience?: ArticleAudience;
  limit?: number;
  showTopics?: boolean;
  initial?: PublicArticleView[];
}) {
  const loaded = useResource((signal) => listHelpArticles({ kind: 'faq', audience }, signal), [audience], !initial);
  const faqs = { ...loaded, data: initial ?? loaded.data };
  const [topic, setTopic] = useState<ArticleTopic | null>(null);
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  if (faqs.error) return <ApiErrorPanel error={faqs.error} onRetry={faqs.reload} />;
  if (!faqs.data) return <LoadingPanel label="Memuat pertanyaan umum..." />;
  if (faqs.data.length === 0) return <EmptyPanel title="Belum ada pertanyaan umum yang diterbitkan." />;

  const topics = [...new Set(faqs.data.map((f) => f.topic))];
  const filtered = faqs.data.filter((f) => topic === null || f.topic === topic).slice(0, limit);

  return (
    <div className="space-y-4">
      {showTopics && topics.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {[null, ...topics].map((t) => (
            <button
              key={t ?? 'all'}
              type="button"
              aria-pressed={topic === t}
              onClick={() => setTopic(t)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${
                topic === t
                  ? 'bg-[#102F60] text-white border-[#102F60]'
                  : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t ? HELP_TOPIC_LABELS[t] : 'Semua'}
            </button>
          ))}
        </div>
      )}
      <div className="space-y-2.5">
        {filtered.map((item) => {
          const isOpen = openSlug === item.slug;
          return (
            <div
              key={item.slug}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenSlug(isOpen ? null : item.slug)}
                className="w-full min-h-[52px] px-4 py-3.5 text-left flex items-center justify-between gap-3"
              >
                <span className="text-sm font-bold text-[#102F60] dark:text-white">{item.title}</span>
                <ChevronDown className={`w-4 h-4 text-[#5B6474] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              <div hidden={!isOpen} className="px-4 pb-4 border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-3">
                <RichText body={item.body} compact />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
