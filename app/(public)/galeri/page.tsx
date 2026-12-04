'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import type { GalleryItem } from '@/packages/schemas';
import { Camera, Film, X } from 'lucide-react';
import { useState } from 'react';

export default function GaleriPage() {
  const { gallery } = useApp();
  const [filter, setFilter] = useState<'ALL' | 'FOTO' | 'VIDEO'>('ALL');
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);

  const items = gallery.filter((g) => filter === 'ALL' || g.type === filter);

  return (
    <PublicShell title="Galeri Kegiatan" showBack>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
              Galeri Kegiatan
            </h1>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
              Dokumentasi sosialisasi program dan aktivitas jamaah di masjid peserta.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1">
            {[
              { key: 'ALL', label: 'Semua' },
              { key: 'FOTO', label: 'Foto' },
              { key: 'VIDEO', label: 'Video' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key as typeof filter)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                  filter === t.key ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightbox(item)}
              className="text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs hover:shadow-md transition"
            >
              <div className="relative aspect-[16/10] bg-slate-200">
                <img
                  src={item.mediaUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-slate-950/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                  {item.type === 'VIDEO' ? <Film className="w-3 h-3" /> : <Camera className="w-3 h-3" />}
                  {item.type}
                </span>
              </div>
              <div className="p-4 space-y-1">
                <p className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400">{item.date}</p>
                <h2 className="text-sm font-bold text-[#102F60] dark:text-white line-clamp-1">{item.title}</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-2">{item.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4">
          <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646]">
            <div className="relative">
              <img
                src={lightbox.mediaUrl}
                alt={lightbox.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[60vh] object-cover"
              />
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-slate-950/70 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-1">
              <p className="text-xs font-bold text-[#15803D]">{lightbox.date}</p>
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">{lightbox.title}</h3>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">{lightbox.caption}</p>
            </div>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
