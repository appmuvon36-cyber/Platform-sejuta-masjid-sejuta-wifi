'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import type { GalleryItem } from '@/packages/schemas';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';

export default function MosqueGalleryPage() {
  const { gallery, mosqueSession, addGalleryItem } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [type, setType] = useState<'FOTO' | 'VIDEO'>('FOTO');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addGalleryItem({
      mosqueId: mosqueSession.mosqueId,
      title: title.trim(),
      caption: caption.trim() || 'Dokumentasi kegiatan masjid.',
      type,
      mediaUrl: '/images/community_mosque_study.jpg',
      date: '03 Des 2026',
    });
    setTitle('');
    setCaption('');
    setModalOpen(false);
  };

  return (
    <MosqueShell title="Galeri Kegiatan" showBack>
      <div className="max-w-3xl space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {gallery.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightbox(item)}
              className="text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs hover:border-[#1769C2] transition"
            >
              <img
                src={item.mediaUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover"
              />
              <div className="p-3.5 space-y-1">
                <p className="text-[11px] font-bold text-[#15803D]">
                  {item.type} • {item.date}
                </p>
                <p className="text-sm font-bold text-[#102F60] dark:text-white line-clamp-1">{item.title}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-2">{item.caption}</p>
              </div>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Foto/Video Kegiatan
        </button>
      </div>

      {/* Lightbox Detail Modal Card */}
      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4">
          <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] overflow-hidden">
            <div className="relative">
              <img
                src={lightbox.mediaUrl}
                alt={lightbox.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[55vh] object-cover"
              />
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Tutup pratinjau"
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-slate-950/70 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-1">
              <p className="text-xs font-bold text-[#15803D]">
                {lightbox.type} • {lightbox.date}
              </p>
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">{lightbox.title}</h3>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">{lightbox.caption}</p>
            </div>
          </div>
        </div>
      )}

      {/* Upload Media Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Tambah Dokumentasi Kegiatan</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jenis Media</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'FOTO' | 'VIDEO')}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option value="FOTO">Foto Kegiatan</option>
                <option value="VIDEO">Video Sosialisasi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Judul Kegiatan *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Keterangan Singkat</label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Simpan ke Galeri
            </button>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
