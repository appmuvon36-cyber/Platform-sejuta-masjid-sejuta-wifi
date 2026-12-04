'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import type { MosqueDocument } from '@/packages/schemas';
import { CheckCircle2, Clock, Download, Eye, FileText, Lock, Plus, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

export default function MosqueDocumentsPage() {
  const { documents, mosqueSession, addMosqueDocument, showToast } = useApp();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<MosqueDocument | null>(null);
  const [title, setTitle] = useState('');
  const [fileName, setFileName] = useState('');
  const [category, setCategory] = useState<MosqueDocument['category']>('SK_DKM');

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !fileName.trim()) return;
    addMosqueDocument({
      mosqueId: mosqueSession.mosqueId,
      title: title.trim(),
      fileName: fileName.trim(),
      category,
      fileSize: '1.1 MB',
    });
    setTitle('');
    setFileName('');
    setUploadOpen(false);
  };

  return (
    <MosqueShell title="Dokumen Masjid" showBack>
      <div className="max-w-3xl space-y-4">
        <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <span>
            Dokumen verifikasi disimpan pada repositori privat dan hanya diakses menggunakan tautan sementara yang aman untuk peninjauan platform.
          </span>
        </div>

        <div className="space-y-2.5">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 shadow-xs"
            >
              <button
                type="button"
                onClick={() => setPreviewDoc(doc)}
                className="flex items-start gap-3 min-w-0 flex-1 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{doc.title}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 font-mono truncate">
                    {doc.fileName} • {doc.fileSize}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold mt-1 text-[#15803D] dark:text-emerald-400">
                    {doc.verified ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    {doc.verified ? 'Terverifikasi Platform' : 'Menunggu Tinjauan'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPreviewDoc(doc)}
                aria-label={`Pratinjau ${doc.fileName}`}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
              >
                <Eye className="w-4 h-4 text-[#102F60] dark:text-white" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Upload Dokumen Baru
        </button>
      </div>

      {/* Modal Card: Pratinjau Dokumen Privat */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Pratinjau Dokumen Privat</h2>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 text-xs">
              <p className="font-bold text-sm text-[#102F60] dark:text-white">{previewDoc.title}</p>
              <p className="font-mono text-[#5B6474] dark:text-slate-300 break-all">
                Berkas: {previewDoc.fileName} ({previewDoc.fileSize})
              </p>
              <p className="text-[#5B6474] dark:text-slate-300">Diunggah: {previewDoc.uploadedAt}</p>
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#1769C2]">
                <Lock className="w-3.5 h-3.5" />
                Tautan akses terbatas aktif 15 menit (khusus pengurus berwenang)
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                showToast(`Mengunduh salinan aman ${previewDoc.fileName}...`);
                setPreviewDoc(null);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Unduh Dokumen Aman
            </button>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleUpload}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Upload Berkas Verifikasi</h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Kategori Berkas</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MosqueDocument['category'])}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option value="SK_DKM">SK Pengurus DKM</option>
                <option value="SURAT_PERMOHONAN">Surat Permohonan WiFi</option>
                <option value="FOTO_MASJID">Foto Masjid</option>
                <option value="DOKUMENTASI_LOKASI">Dokumentasi Lokasi Router</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Judul Dokumen *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masukkan judul dokumen resmi masjid"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nama Berkas (.pdf / .jpg) *</label>
              <input
                type="text"
                required
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Masukkan nama berkas dokumen beserta ekstensi"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Unggah Dokumen
            </button>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
