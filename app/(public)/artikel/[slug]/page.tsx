'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { SEED_ARTICLES } from '@/lib/data/articles';
import { useApp } from '@/lib/store/AppContext';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Share2,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';

export default function ArtikelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { showToast } = useApp();
  const [copied, setCopied] = useState(false);

  const currentIdx = SEED_ARTICLES.findIndex((a) => a.slug === slug);
  const article = currentIdx >= 0 ? SEED_ARTICLES[currentIdx] : SEED_ARTICLES[0];
  const prevArticle = currentIdx > 0 ? SEED_ARTICLES[currentIdx - 1] : null;
  const nextArticle =
    currentIdx >= 0 && currentIdx < SEED_ARTICLES.length - 1
      ? SEED_ARTICLES[currentIdx + 1]
      : SEED_ARTICLES[1];

  const relatedArticles = SEED_ARTICLES.filter(
    (a) => a.id !== article.id && a.category === article.category
  ).slice(0, 3);

  const handleShare = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
    }
    setCopied(true);
    showToast('Tautan artikel berhasil disalin.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <PublicShell title={article.category} showBack backHref="/artikel">
      <article className="max-w-3xl mx-auto space-y-6">
        {/* Breadcrumb & Meta */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/artikel"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Semua 20 Artikel Program
            </Link>
            <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-300 text-xs font-bold">
              {article.category}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white leading-tight">
            {article.title}
          </h1>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6474] dark:text-slate-300 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <User className="w-3.5 h-3.5 text-[#1769C2]" />
                {article.author}
              </span>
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

        {/* Cover Image */}
        <div className="rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-sm">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full h-56 sm:h-80 object-cover"
          />
        </div>

        {/* Lead Excerpt */}
        <p className="text-base sm:text-lg font-semibold text-[#102F60] dark:text-slate-100 leading-relaxed bg-[#EBF5FB] dark:bg-[#142646] border-l-4 border-[#15803D] rounded-r-2xl p-4 sm:p-5">
          {article.excerpt}
        </p>

        {/* Key Highlights Box */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xs">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white uppercase tracking-wider">
            Poin Penting Artikel
          </h2>
          <ul className="space-y-2 text-xs sm:text-sm text-[#172033] dark:text-slate-200">
            {article.highlights.map((hl) => (
              <li key={hl} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{hl}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Full Article Sections */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 space-y-6 shadow-xs">
          {article.sections.map((sec) => (
            <div key={sec.heading} className="space-y-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
                {sec.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#172033] dark:text-slate-200 leading-relaxed">
                {sec.body}
              </p>
            </div>
          ))}
        </section>

        {/* CTA Banner */}
        <section className="rounded-3xl bg-gradient-to-r from-[#102F60] to-[#15803D] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold">
              Dukung Masjid Sekitar Anda Terhubung WiFi
            </h2>
            <p className="text-xs text-slate-200 leading-relaxed">
              Isi formulir minat berlangganan internet rumah berbayar (tanpa transaksi di web; diproses di luar platform setelah dihubungi Super Admin) untuk membantu masjid mencapai target 25 rumah tangga dan menerima Free WiFi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href="/daftar-minat"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#102F60] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              Daftar Minat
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

        {/* Previous / Next Navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {prevArticle ? (
            <Link
              href={`/artikel/${prevArticle.slug}`}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#1769C2] transition"
            >
              <span className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">
                ← Artikel Sebelumnya
              </span>
              <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white mt-1 line-clamp-2">
                {prevArticle.title}
              </p>
            </Link>
          ) : (
            <div />
          )}

          {nextArticle && (
            <Link
              href={`/artikel/${nextArticle.slug}`}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-right hover:border-[#15803D] transition"
            >
              <span className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">
                Artikel Berikutnya →
              </span>
              <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white mt-1 line-clamp-2">
                {nextArticle.title}
              </p>
            </Link>
          )}
        </div>

        {/* Related Articles */}
        {relatedArticles.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">
              Artikel Terkait Lainnya
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/artikel/${rel.slug}`}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 space-y-2 hover:border-[#15803D] transition"
                >
                  <img
                    src={rel.imageUrl}
                    alt={rel.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-24 rounded-xl object-cover"
                  />
                  <p className="text-xs font-bold text-[#102F60] dark:text-white line-clamp-2">
                    {rel.title}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </PublicShell>
  );
}
