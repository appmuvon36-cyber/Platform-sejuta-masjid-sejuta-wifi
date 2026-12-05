'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { SEED_ARTICLES } from '@/lib/data/articles';
import type { ArticleCategory } from '@/packages/schemas';
import { ArrowRight, BookOpen, Clock, Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

const CATEGORIES: Array<'Semua' | ArticleCategory> = [
  'Semua',
  'Program WiFi',
  'Ramadhan & Tadarusan',
  'Manfaat Masjid',
  'Komunitas',
];

export default function ArtikelIndexPage() {
  const [category, setCategory] = useState<'Semua' | ArticleCategory>('Semua');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SEED_ARTICLES.filter((item) => {
      const matchCat = category === 'Semua' || item.category === category;
      const matchQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [category, query]);

  const featured = SEED_ARTICLES[0];

  return (
    <PublicShell title="Artikel Program" showBack>
      <div className="space-y-6">
        {/* Header Section */}
        <section className="rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#15803D] text-white p-5 sm:p-7 space-y-3 shadow-md">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            Pustaka {SEED_ARTICLES.length} Artikel Program &amp; Ramadhan
          </span>
          <h1 className="text-xl sm:text-3xl font-extrabold leading-tight">
            Artikel &amp; Wawasan Sejuta Masjid, Sejuta WiFi
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
            Kumpulan artikel lengkap mengenai manfaat WiFi di masjid, kebersamaan malam Ramadhan dan tadarusan, tata kelola DKM modern, serta gerakan meramaikan masjid melalui gotong royong digital.
          </p>
        </section>

        {/* Featured Article Banner */}
        {featured && !query.trim() && category === 'Semua' && (
          <Link
            href={`/artikel/${featured.slug}`}
            className="block rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs hover:border-[#15803D] transition group"
          >
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 relative min-h-[200px]">
                <img
                  src={featured.imageUrl}
                  alt={featured.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                />
              </div>
              <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-300">
                      Artikel Utama • {featured.category}
                    </span>
                    <span className="text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {featured.readMinutes} menit baca
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white leading-snug group-hover:text-[#15803D] dark:group-hover:text-emerald-400 transition">
                    {featured.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
                    {featured.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold">
                  <span className="text-[#5B6474] dark:text-slate-400">
                    {featured.publishedAt} • {featured.author}
                  </span>
                  <span className="text-[#1769C2] dark:text-[#56B8E8] inline-flex items-center gap-1.5">
                    Baca Selengkapnya
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </div>
          </Link>
        )}

        {/* Search & Filter */}
        <section className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari artikel tentang WiFi masjid, Ramadhan, tadarusan..."
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const count =
                cat === 'Semua'
                  ? SEED_ARTICLES.length
                  : SEED_ARTICLES.filter((a) => a.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border transition ${
                    category === cat
                      ? 'bg-[#102F60] text-white border-[#102F60]'
                      : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300 hover:border-[#1769C2]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </section>

        {/* 20 Articles Grid (Full-Page Links, NO Modal Cards) */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center text-sm text-[#5B6474] dark:text-slate-300">
            Tidak ditemukan artikel yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item, idx) => (
              <Link
                key={item.id}
                href={`/artikel/${item.slug}`}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden flex flex-col shadow-xs hover:border-[#15803D] transition group"
              >
                <div className="relative aspect-[16/9] overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#102F60]/90 text-white text-[11px] font-bold tabular-nums">
                    #{String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#15803D] dark:text-emerald-400">{item.category}</span>
                      <span className="text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {item.readMinutes} mnt
                      </span>
                    </div>
                    <h2 className="text-sm sm:text-base font-extrabold text-[#102F60] dark:text-white leading-snug group-hover:text-[#15803D] dark:group-hover:text-emerald-400 transition">
                      {item.title}
                    </h2>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {item.excerpt}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] text-xs">
                    <span className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.publishedAt}</span>
                    <span className="font-bold text-[#1769C2] dark:text-[#56B8E8] inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      Baca Halaman
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </section>
        )}
      </div>
    </PublicShell>
  );
}
