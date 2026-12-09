'use client';

import { RichText } from '@/components/content/RichText';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { SupportShell } from '@/components/support/SupportShell';
import { ARTICLE_TOPIC } from '@/lib/api/supportLabels';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { listHelpArticles, type PublicArticleView } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Activity, BookOpen, FileText, Lightbulb, Megaphone, PlusCircle, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function SupportHelpCenterPage() {
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim(), 300);
  const guides = useResource((signal) => listHelpArticles({ kind: 'guide', q: q || undefined }, signal), [q]);
  const [selected, setSelected] = useState<PublicArticleView | null>(null);

  const shortcuts = [
    { label: 'FAQ', href: '/support/faq', icon: BookOpen },
    { label: 'Buat Tiket', href: '/support/tickets/new', icon: PlusCircle },
    { label: 'Pengumuman', href: '/support/announcements', icon: Megaphone },
    { label: 'Status Layanan', href: '/support/status', icon: Activity },
  ];

  return (
    <SupportShell title="Pusat Bantuan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
            placeholder="Cari panduan, contoh: instalasi, akun..."
            aria-label="Cari panduan"
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center justify-center text-center gap-2.5 hover:border-[#15803D]"
              >
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-extrabold text-[#102F60] dark:text-white leading-snug">{item.label}</span>
              </Link>
            );
          })}
        </div>

        <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Panduan</h2>
        {guides.error ? (
          <ApiErrorPanel error={guides.error} onRetry={guides.reload} />
        ) : !guides.data ? (
          <LoadingPanel />
        ) : guides.data.length === 0 ? (
          <EmptyPanel title={q ? 'Panduan tidak ditemukan' : 'Belum ada panduan terbit'} />
        ) : (
          <div className="space-y-2">
            {guides.data.map((g) => (
              <button
                key={g.slug}
                type="button"
                onClick={() => setSelected(g)}
                className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 hover:border-[#15803D]"
              >
                <FileText className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white">{g.title}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{ARTICLE_TOPIC[g.topic] ?? g.topic}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-[#B45309] flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-bold text-[#102F60] dark:text-white">Belum menemukan jawaban?</p>
            <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">Buat tiket bantuan dan tim platform akan membalas di tiket Anda.</p>
            <Link href="/support/tickets/new" className="inline-block px-3 py-2 rounded-lg bg-[#15803D] text-white font-bold text-xs">
              Buat Tiket Bantuan →
            </Link>
          </div>
        </div>
      </div>
      <ModalCard open={selected !== null} onClose={() => setSelected(null)} title={selected?.title ?? ''}>
        {selected && <RichText body={selected.body} />}
      </ModalCard>
    </SupportShell>
  );
}
