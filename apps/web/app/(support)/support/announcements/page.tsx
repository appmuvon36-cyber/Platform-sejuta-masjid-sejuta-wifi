'use client';

import { RichText } from '@/components/content/RichText';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { SupportShell } from '@/components/support/SupportShell';
import { formatDate } from '@/lib/api/labels';
import { ARTICLE_TOPIC } from '@/lib/api/supportLabels';
import { useResource } from '@/lib/api/useResource';
import { listHelpArticles, type PublicArticleView } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Megaphone } from 'lucide-react';
import { useState } from 'react';

export default function SupportAnnouncementsPage() {
  const announcements = useResource((signal) => listHelpArticles({ kind: 'announcement' }, signal), []);
  const [selected, setSelected] = useState<PublicArticleView | null>(null);

  return (
    <SupportShell title="Pengumuman" showBack backHref="/support/dashboard">
      <div className="space-y-3">
        {announcements.error ? (
          <ApiErrorPanel error={announcements.error} onRetry={announcements.reload} />
        ) : !announcements.data ? (
          <LoadingPanel />
        ) : announcements.data.length === 0 ? (
          <EmptyPanel title="Belum ada pengumuman terbit" />
        ) : (
          announcements.data.map((a) => (
            <button
              key={a.slug}
              type="button"
              onClick={() => setSelected(a)}
              className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 hover:border-[#15803D]"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-[#B45309] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">{a.title}</p>
                {a.summary && <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-2">{a.summary}</p>}
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  {ARTICLE_TOPIC[a.topic] ?? a.topic} • {formatDate(a.published_at)}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
      <ModalCard open={selected !== null} onClose={() => setSelected(null)} title={selected?.title ?? ''} subtitle={selected ? formatDate(selected.published_at) : undefined}>
        {selected && <RichText body={selected.body} />}
      </ModalCard>
    </SupportShell>
  );
}
