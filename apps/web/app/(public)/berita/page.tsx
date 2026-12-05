'use client';

import { SmartDiscoveryPanel } from '@/components/integrations/SmartDiscoveryPanel';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { ArrowRight, BookOpen, Clock, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function BeritaPage() {
  const { news } = useApp();
  const [category, setCategory] = useState<'Semua' | 'Program' | 'Edukasi' | 'Kegiatan'>('Semua');

  const filtered = news.filter((item) => category === 'Semua' || item.category === category);

  return (
    <PublicShell title="Berita & Kegiatan" showBack>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Berita &amp; Kegiatan
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Informasi resmi peluncuran program, aktivitas literasi digital masjid, dan edukasi internet sehat.
          </p>
        </div>

        {/* Link Banner ke Halaman Khusus 20 Artikel */}
        <section className="rounded-2xl bg-gradient-to-r from-[#102F60] to-[#15803D] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              <Sparkles className="w-3.5 h-3.5" />
              Halaman Khusus Artikel (20 Artikel Lengkap)
            </span>
            <h2 className="text-base sm:text-lg font-extrabold">
              Pustaka Artikel Program, Ramadhan, Tadarusan &amp; Meramaikan Masjid
            </h2>
            <p className="text-xs text-slate-100/90 max-w-2xl">
              Setiap artikel tersedia dalam halaman UI tersendiri mengenai manfaat WiFi di masjid, kebersamaan malam Ramadhan, hingga panduan tata kelola DKM.
            </p>
          </div>
          <Link
            href="/artikel"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white text-[#102F60] hover:bg-emerald-50 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0 transition"
          >
            Jelajahi 20 Artikel Lengkap
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>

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

        {/* Articles List — Every article opens as its own dedicated page (/berita/[id]), NO modal */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <Link
              key={item.id}
              href={`/berita/${item.id}`}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden flex flex-col shadow-xs hover:border-[#15803D] transition group"
            >
              <img
                src={item.imageUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/9] object-cover group-hover:scale-[1.02] transition duration-300"
              />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[#15803D] dark:text-emerald-400">{item.category}</span>
                    <span className="text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {item.readMinutes} mnt
                    </span>
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white leading-snug group-hover:text-[#15803D] dark:group-hover:text-emerald-400 transition">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-3">
                    {item.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <span className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.publishedAt}</span>
                  <span className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    Baca Halaman
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Live Google Search & Maps Grounding */}
        <SmartDiscoveryPanel
          initialQuery="perkembangan internet komunitas dan literasi digital masjid di Indonesia"
          mode="search"
        />
      </div>
    </PublicShell>
  );
}
