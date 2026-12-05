'use client';

import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDate } from '@/lib/api/labels';
import { usePagedList } from '@/lib/api/usePagedList';
import { listPublicGallery, type GalleryItemView } from '@sejuta/api-client';
import { X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

/** Published photos (GET /public/gallery), optionally of one mosque, with a lightbox. */
export function PublicGallery({ mosqueId, emptyTitle }: { mosqueId?: string; emptyTitle: string }) {
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<GalleryItemView | null>(null);
  const list = usePagedList<GalleryItemView>(
    (cursor, signal) => listPublicGallery({ mosqueId, cursor }, signal),
    [mosqueId, version],
  );

  if (list.error && list.items.length === 0) {
    return <ApiErrorPanel error={list.error} onRetry={() => setVersion((v) => v + 1)} />;
  }
  if (list.loading && list.items.length === 0) return <LoadingPanel label="Memuat galeri..." />;
  if (list.items.length === 0) return <EmptyPanel title={emptyTitle} />;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOpen(item)}
            className="text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs hover:shadow-md transition"
          >
            <div className="relative aspect-[16/10] bg-slate-200 dark:bg-slate-800">
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is */}
              <img src={item.image_url} alt={item.title} loading="lazy" className="w-full h-full object-cover" />
            </div>
            <div className="p-4 space-y-1">
              <p className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400">
                {item.mosque_name ?? 'Kegiatan Program'}
                {item.taken_on ? ` • ${formatDate(item.taken_on)}` : ''}
              </p>
              <h2 className="text-sm font-bold text-[#102F60] dark:text-white line-clamp-1">{item.title}</h2>
              {item.caption && <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-2">{item.caption}</p>}
            </div>
          </button>
        ))}
      </div>
      {list.error ? <ApiErrorPanel error={list.error} /> : null}
      {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open.title}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4"
        >
          <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646]">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is */}
              <img src={open.image_url} alt={open.title} className="w-full max-h-[60vh] object-contain bg-slate-950" />
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Tutup foto"
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-slate-950/70 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-1">
              {open.taken_on && <p className="text-xs font-bold text-[#15803D]">{formatDate(open.taken_on)}</p>}
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">{open.title}</h3>
              {open.caption && <p className="text-xs text-[#5B6474] dark:text-slate-300">{open.caption}</p>}
              {open.mosque_slug && (
                <Link href={`/masjid/${open.mosque_slug}`} className="inline-block pt-1 text-xs font-bold text-[#1769C2] hover:underline">
                  {open.mosque_name} →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
