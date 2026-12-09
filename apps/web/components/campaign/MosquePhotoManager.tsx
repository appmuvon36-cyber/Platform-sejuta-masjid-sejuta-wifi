'use client';

import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { apiErrorMessage } from '@/lib/api/messages';
import type { Resource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  IMAGE_UPLOAD_MAX_BYTES,
  IMAGE_UPLOAD_TYPES,
  addMosquePhoto,
  deleteMosquePhoto,
  type ManagedGalleryItemView,
  type MosqueProfile,
} from '@sejuta/api-client';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { EyeOff, ImagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';

const MAX_FILES_PER_UPLOAD = 10;

/**
 * The mosque's photos, uploaded from the campaign form. They are the mosque
 * gallery photos: the newest one is the campaign's cover in the public list,
 * and all of them appear on the campaign and mosque pages.
 */
export function MosquePhotoManager({
  mosque,
  photos,
  canManage,
}: {
  mosque: MosqueProfile;
  photos: Resource<ManagedGalleryItemView[]>;
  canManage: boolean;
}) {
  const { showToast } = useApp();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ManagedGalleryItemView | null>(null);
  const [deleting, setDeleting] = useState(false);

  const upload = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    setError(null);
    if (files.length > MAX_FILES_PER_UPLOAD) {
      setError(`Unggah maksimal ${MAX_FILES_PER_UPLOAD} foto sekaligus.`);
      return;
    }
    const invalid = files.find((f) => !(IMAGE_UPLOAD_TYPES as readonly string[]).includes(f.type) || f.size > IMAGE_UPLOAD_MAX_BYTES);
    if (invalid) {
      setError(`"${invalid.name}" tidak dapat diunggah. Gunakan foto JPG, PNG, atau WebP maksimal 5 MB.`);
      return;
    }
    setUploading(true);
    let added = 0;
    try {
      for (const file of files) {
        await addMosquePhoto(mosque.id, file, { title: `Foto ${mosque.name}`.slice(0, 120) });
        added += 1;
      }
      showToast(`${added} foto masjid ditambahkan.`);
    } catch (err) {
      setError(
        added > 0
          ? `${added} foto tersimpan, sisanya gagal: ${apiErrorMessage(err, 'Foto gagal diunggah.')}`
          : apiErrorMessage(err, 'Foto gagal diunggah.'),
      );
    } finally {
      setUploading(false);
      photos.reload();
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteMosquePhoto(mosque.id, toDelete.id);
      showToast('Foto dihapus.');
      setToDelete(null);
      photos.reload();
    } catch (err) {
      setError(apiErrorMessage(err, 'Foto gagal dihapus.'));
    } finally {
      setDeleting(false);
    }
  };

  const items = photos.data ?? [];

  return (
    <div className="space-y-2.5">
      <div>
        <p className="text-xs font-bold text-[#102F60] dark:text-white">Foto Masjid</p>
        <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
          Foto terbaru menjadi sampul kampanye. Semua foto tampil di halaman kampanye dan profil masjid. Hindari foto yang memperlihatkan
          data pribadi warga.
        </p>
      </div>
      {photos.error ? (
        <ApiErrorPanel error={photos.error} onRetry={photos.reload} />
      ) : !photos.data ? (
        <LoadingPanel label="Memuat foto masjid..." />
      ) : items.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2">
          {items.map((item, index) => (
            <li key={item.id} className="relative rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F]">
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is */}
              <img src={item.image_url} alt={item.title} loading="lazy" className="w-full aspect-square object-cover" />
              {index === 0 && item.status !== 'hidden' && (
                <span className="absolute bottom-1 left-1 rounded-md bg-[#102F60] text-white text-[10px] font-bold px-1.5 py-0.5">Sampul</span>
              )}
              {item.status === 'hidden' && (
                <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-md bg-amber-600 text-white text-[10px] font-bold px-1.5 py-0.5">
                  <EyeOff className="w-3 h-3" /> Disembunyikan
                </span>
              )}
              {canManage && (
                <button
                  type="button"
                  onClick={() => setToDelete(item)}
                  aria-label={`Hapus ${item.title}`}
                  className="absolute top-1 right-1 min-w-[32px] min-h-[32px] rounded-lg bg-white/95 text-[#B91C1C] flex items-center justify-center shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Belum ada foto masjid.</p>
      )}
      {error && (
        <p role="alert" className="text-[11px] text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {canManage && (
        <label
          className={`min-h-[40px] px-3 rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center gap-1.5 ${
            uploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
          {uploading ? 'Mengunggah foto...' : 'Unggah Foto Masjid'}
          <input
            type="file"
            accept={IMAGE_UPLOAD_TYPES.join(',')}
            multiple
            disabled={uploading}
            className="sr-only"
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        title="Hapus foto ini?"
        description="Foto akan dihapus permanen dari halaman kampanye dan profil masjid."
        confirmLabel="Hapus Foto"
        destructive
        loading={deleting}
        onConfirm={() => void remove()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
