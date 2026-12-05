'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function FaqPage() {
  const { faqs } = useApp();
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id || null);
  const [category, setCategory] = useState<'Semua' | 'Umum' | 'Rumah Tangga' | 'Masjid' | 'Privasi'>('Semua');

  const filtered = faqs.filter((f) => category === 'Semua' || f.category === category);

  return (
    <PublicShell title="Pertanyaan Umum (FAQ)" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Pertanyaan Umum (FAQ)
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Jawaban resmi atas pertanyaan seputar mekanisme kampanye, biaya, aktivasi 12 bulan, dan privasi data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['Semua', 'Umum', 'Rumah Tangga', 'Masjid', 'Privasi'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${
                category === cat
                  ? 'bg-[#102F60] text-white border-[#102F60]'
                  : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="w-full min-h-[52px] px-4 py-3.5 text-left flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-bold text-[#102F60] dark:text-white">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5B6474] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-3">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#102F60] dark:text-white">Masih ada pertanyaan lain?</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Tim dukungan kami siap membantu Anda.</p>
          </div>
          <Link
            href="/hubungi"
            className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center"
          >
            Hubungi Kami →
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
