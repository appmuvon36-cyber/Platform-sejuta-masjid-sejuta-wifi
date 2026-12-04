'use client';

import { SmartDiscoveryPanel } from '@/components/integrations/SmartDiscoveryPanel';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import type { NewsArticle } from '@/packages/schemas';
import { BookOpen, Clock, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function BeritaContent() {
  const params = useSearchParams();
  const initialArticleId = params.get('article');
  const { news } = useApp();

  const [category, setCategory] = useState<'Semua' | 'Program' | 'Edukasi' | 'Kegiatan'>('Semua');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(() =>
    initialArticleId ? news.find((n) => n.id === initialArticleId) || null : null
  );

  const filtered = news.filter((item) => category === 'Semua' || item.category === category);

  return (
    <PublicShell title="Berita & Kegiatan" showBack>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Berita & Kegiatan
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Informasi resmi peluncuran program, aktivitas literasi digital masjid, dan edukasi internet sehat.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {(['Semua', 'Program', 'Edukasi', 'Kegiatan'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border transition ${
                category === cat
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Articles List */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden flex flex-col shadow-xs"
            >
              <img
                src={item.imageUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/9] object-cover"
              />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[#15803D] dark:text-emerald-400">{item.category}</span>
                    <span className="text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {item.readMinutes} mnt
                    </span>
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-3">
                    {item.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <span className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.publishedAt}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(item)}
                    className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline inline-flex items-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Baca Artikel
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Live Google Search & Maps Grounding */}
        <SmartDiscoveryPanel
          initialQuery="perkembangan internet komunitas dan literasi digital masjid di Indonesia"
          mode="search"
        />
      </div>

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[#15803D]">{selectedArticle.category} • {selectedArticle.publishedAt}</span>
                <h3 className="text-lg font-extrabold text-[#102F60] dark:text-white mt-0.5">
                  {selectedArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={selectedArticle.imageUrl}
              alt={selectedArticle.title}
              referrerPolicy="no-referrer"
              className="w-full h-52 object-cover rounded-2xl"
            />
            <p className="text-sm text-[#172033] dark:text-slate-200 leading-relaxed">
              {selectedArticle.content}
            </p>
          </div>
        </div>
      )}
    </PublicShell>
  );
}

export default function BeritaPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat berita...</div>}>
      <BeritaContent />
    </Suspense>
  );
}
