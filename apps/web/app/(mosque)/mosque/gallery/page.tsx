'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDate } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  IMAGE_UPLOAD_MAX_BYTES,
  IMAGE_UPLOAD_TYPES,
  addMosquePhoto,
  deleteMosquePhoto,
  listMosqueGallery,
  updateMosquePhoto,
  type ManagedGalleryItemView,
  type MosqueProfile,
} from '@sejuta/api-client';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';

const inputClass =
  'w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm';

interface FormState {
  item: ManagedGalleryItemView | null;
  title: string;
  caption: string;
  takenOn: string;
}

function GalleryBody({ mosque }: { mosque: MosqueProfile }) {
  const { showToast } = useApp();
  const photos = useResource((signal) => listMosqueGallery(mosque.id, signal), [mosque.id]);
  const [form, setForm] = useState<FormState | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ManagedGalleryItemView | null>(null);

  const openNew = () => {
    setFile(null);
    setFormError(null);
    setForm({ item: null, title: '', caption: '', takenOn: '' });
  };
  const openEdit = (item: ManagedGalleryItemView) => {
    setFormError(null);
    setForm({ item, title: item.title, caption: item.caption ?? '', takenOn: item.taken_on ?? '' });
  };

  const pickFile = (picked: File | null) => {
    setFormError(null);
    if (picked && !(IMAGE_UPLOAD_TYPES as readonly string[]).includes(picked.type)) {
      setFormError('Format foto harus JPG, PNG, atau WebP.');
      setFile(null);
      return;
    }
    if (picked && picked.size > IMAGE_UPLOAD_MAX_BYTES) {
      setFormError('Ukuran foto maksimal 5 MB.');
      setFile(null);
      return;
    }
    setFile(picked);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const title = form.title.trim();
    if (title.length < 3) {
      setFormError('Judul foto minimal 3 karakter.');
      return;
    }
    if (!form.item && !file) {
      setFormError('Pilih foto yang akan diunggah.');
      return;
    }
    setBusy(true);
    setFormError(null);
    const fields = { title, caption: form.caption.trim() || null, taken_on: form.takenOn || null };
    try {
      if (form.item) {
        await updateMosquePhoto(mosque.id, form.item.id, fields);
        showToast('Keterangan foto diperbarui.');
      } else if (file) {
        await addMosquePhoto(mosque.id, file, { title, caption: fields.caption, takenOn: fields.taken_on });
        showToast('Foto ditambahkan ke galeri masjid.');
      }
      setForm(null);
      photos.reload();
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Foto gagal disimpan.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await deleteMosquePhoto(mosque.id, toDelete.id);
      showToast('Foto dihapus dari galeri.');
      setToDelete(null);
      photos.reload();
    } catch (error) {
      showToast(apiErrorMessage(error, 'Foto gagal dihapus.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-xs text-[#5B6474] dark:text-slate-300">
        Foto tampil di halaman publik masjid setelah masjid terverifikasi dan profilnya ditampilkan ke publik. Hindari foto yang
        memperlihatkan data pribadi warga.
      </p>

      {photos.error ? (
        <ApiErrorPanel error={photos.error} onRetry={photos.reload} />
      ) : !photos.data ? (
        <LoadingPanel label="Memuat galeri..." />
      ) : photos.data.length === 0 ? (
        <EmptyPanel title="Belum ada foto kegiatan." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {photos.data.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs"
            >
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is */}
                <img src={item.image_url} alt={item.title} loading="lazy" className="w-full aspect-[16/10] object-cover" />
                {item.status === 'hidden' && (
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold px-2.5 py-1">
                    <EyeOff className="w-3 h-3" />
                    Disembunyikan moderator
                  </span>
                )}
              </div>
              <div className="p-3.5 space-y-1">
                {item.taken_on && <p className="text-[11px] font-bold text-[#15803D]">{formatDate(item.taken_on)}</p>}
                <p className="text-sm font-bold text-[#102F60] dark:text-white line-clamp-1">{item.title}</p>
                {item.caption && <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-2">{item.caption}</p>}
                {item.hidden_reason && <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">Alasan: {item.hidden_reason}</p>}
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(item)}
                    className="min-h-[40px] px-3 rounded-xl border border-red-200 dark:border-red-900 text-xs font-bold text-[#B91C1C] inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        Tambah Foto Kegiatan
      </button>

      {form && (
        <div role="dialog" aria-modal="true" aria-label="Foto kegiatan" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={submit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">{form.item ? 'Ubah Keterangan Foto' : 'Tambah Foto Kegiatan'}</h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Tutup" className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            {!form.item && (
              <div>
                <label htmlFor="photo-file" className="block text-xs font-bold mb-1">
                  Foto (JPG, PNG, WebP; maks. 5 MB) *
                </label>
                <input
                  id="photo-file"
                  type="file"
                  required
                  accept={IMAGE_UPLOAD_TYPES.join(',')}
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  className="w-full text-sm file:mr-3 file:min-h-[40px] file:px-3 file:rounded-xl file:border-0 file:bg-[#102F60] file:text-white file:text-xs file:font-bold"
                />
              </div>
            )}
            <div>
              <label htmlFor="photo-title" className="block text-xs font-bold mb-1">
                Judul *
              </label>
              <input
                id="photo-title"
                required
                minLength={3}
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="photo-caption" className="block text-xs font-bold mb-1">
                Keterangan
              </label>
              <textarea
                id="photo-caption"
                maxLength={500}
                rows={3}
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                className={`${inputClass} py-2`}
              />
            </div>
            <div>
              <label htmlFor="photo-date" className="block text-xs font-bold mb-1">
                Tanggal Kegiatan
              </label>
              <input
                id="photo-date"
                type="date"
                value={form.takenOn}
                onChange={(e) => setForm({ ...form, takenOn: e.target.value })}
                className={inputClass}
              />
            </div>
            {formError && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                {formError}
              </p>
            )}
            <button type="submit" disabled={busy} className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold disabled:opacity-60">
              {busy ? 'Menyimpan...' : form.item ? 'Simpan Perubahan' : 'Unggah Foto'}
            </button>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Hapus foto ini?"
        description="Foto akan dihapus permanen dari galeri dan halaman publik masjid."
        confirmLabel="Hapus Foto"
        destructive
        loading={busy}
        onConfirm={() => void remove()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

export default function MosqueGalleryPage() {
  return (
    <MosqueShell title="Galeri Kegiatan" showBack>
      <WithMosque>{(mosque) => <GalleryBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
