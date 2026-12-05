'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { SEED_ARTICLES } from '@/lib/data/articles';
import { useApp } from '@/lib/store/AppContext';
import { ArrowLeft, ArrowRight, Calendar, Check, Clock, Share2, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';

export default function BeritaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { news, showToast } = useApp();
  const [copied, setCopied] = useState(false);

  const article = news.find((n) => n.id === id) || news[0];
  const related = news.filter((n) => n.id !== article?.id);
  const featuredArticles = SEED_ARTICLES.slice(0, 3);

  const handleShare = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
    }
    setCopied(true);
    showToast('Tautan berita berhasil disalin.');
    setTimeout(() => setCopied(false), 2000);
  };

  if (!article) {
    return (
      <PublicShell title="Berita" showBack backHref="/berita">
        <div className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-[#142646] p-8 text-center text-sm">
          Berita tidak ditemukan.
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell title={article.category} showBack backHref="/berita">
      <article className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/berita"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Berita &amp; Kegiatan
            </Link>
            <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-300 text-xs font-bold">
              {article.category}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white leading-tight">
            {article.title}
          </h1>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6474] dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#15803D]" />
                {article.publishedAt}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#B45309]" />
                {article.readMinutes} menit baca
              </span>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? 'Tautan Disalin' : 'Bagikan'}
            </button>
          </div>
        </div>

        <div className="rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-sm">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full h-56 sm:h-80 object-cover"
          />
        </div>

        <p className="text-base sm:text-lg font-semibold text-[#102F60] dark:text-slate-100 leading-relaxed bg-[#EBF5FB] dark:bg-[#142646] border-l-4 border-[#15803D] rounded-r-2xl p-4 sm:p-5">
          {article.excerpt}
        </p>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 space-y-4 shadow-xs">
          <p className="text-sm sm:text-base text-[#172033] dark:text-slate-200 leading-relaxed">
            {article.content}
          </p>
          <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-start gap-2.5 text-xs text-[#15803D] dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Program Sejuta Masjid, Sejuta WiFi berjalan dengan skema gotong royong: tanpa donasi uang tunai dan tanpa transaksi pembayaran di dalam platform web. Warga yang mengisi formulir minat akan dihubungi Super Admin untuk proses pemasangan WiFi rumah berbayar di luar platform guna mendukung masjid menerima Free WiFi.
            </span>
          </div>
        </section>

        {/* Link ke Pustaka 20 Artikel */}
        <section className="rounded-2xl bg-gradient-to-r from-[#102F60] to-[#15803D] text-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Jelajahi 20 Artikel Lengkap Program &amp; Ramadhan</h2>
              <p className="text-xs text-slate-200">
                Baca pembahasan mendalam per halaman artikel tentang manfaat WiFi masjid, tadarusan, dan meramaikan masjid.
              </p>
            </div>
            <Link
              href="/artikel"
              className="min-h-[40px] px-4 rounded-xl bg-white text-[#102F60] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
            >
              Semua 20 Artikel
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {featuredArticles.map((art) => (
              <Link
                key={art.id}
                href={`/artikel/${art.slug}`}
                className="rounded-xl bg-white/10 hover:bg-white/20 p-3 text-xs font-bold transition line-clamp-2"
              >
                {art.title}
              </Link>
            ))}
          </div>
        </section>

        {related.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">
              Berita Lainnya
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {related.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/berita/${rel.id}`}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-3 hover:border-[#15803D] transition"
                >
                  <img
                    src={rel.imageUrl}
                    alt={rel.title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
                      {rel.category} • {rel.publishedAt}
                    </span>
                    <p className="text-xs font-bold text-[#102F60] dark:text-white line-clamp-2 mt-0.5">
                      {rel.title}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </PublicShell>
  );
}
