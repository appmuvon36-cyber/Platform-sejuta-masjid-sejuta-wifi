'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDate } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  DOCUMENT_UPLOAD_MAX_BYTES,
  DOCUMENT_UPLOAD_TYPES,
  getMosqueDocumentLink,
  listMosqueDocuments,
  uploadMosqueDocument,
  type MosqueDocumentType,
  type MosqueDocumentView,
  type MosqueProfile,
} from '@sejuta/api-client';
import { DOCUMENT_TYPE_LABELS } from '@/lib/api/reviewLabels';
import { CheckCircle2, Clock, Download, FileText, Plus, ShieldAlert, ShieldCheck, X, XCircle } from 'lucide-react';
import { useState } from 'react';


function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function ReviewBadge({ doc }: { doc: MosqueDocumentView }) {
  if (doc.scan_status === 'infected') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C]">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        Terdeteksi berbahaya, unggah ulang dari berkas asli
      </span>
    );
  }
  if (doc.scan_status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C]">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Gagal diperiksa keamanannya, unggah ulang berkasnya
      </span>
    );
  }
  if (doc.scan_status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Sedang diperiksa keamanannya
      </span>
    );
  }
  if (doc.review_status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Disetujui platform
      </span>
    );
  }
  if (doc.review_status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C]">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Ditolak{doc.review_note ? `: ${doc.review_note}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Menunggu tinjauan
    </span>
  );
}

function DocumentsBody({ mosque }: { mosque: MosqueProfile }) {
  const { showToast } = useApp();
  const docs = useResource((signal) => listMosqueDocuments(mosque.id, signal), [mosque.id]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docType, setDocType] = useState<MosqueDocumentType>('takmir_decree');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const pickFile = (picked: File | null) => {
    setFormError(null);
    if (picked && !(DOCUMENT_UPLOAD_TYPES as readonly string[]).includes(picked.type)) {
      setFormError('Format berkas harus PDF, JPG, PNG, atau WebP.');
      setFile(null);
      return;
    }
    if (picked && picked.size > DOCUMENT_UPLOAD_MAX_BYTES) {
      setFormError('Ukuran berkas maksimal 10 MB.');
      setFile(null);
      return;
    }
    setFile(picked);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setFormError('Pilih berkas yang akan diunggah.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await uploadMosqueDocument(mosque.id, docType, file);
      showToast('Dokumen berhasil diunggah dan menunggu tinjauan platform.');
      setUploadOpen(false);
      setFile(null);
      docs.reload();
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Dokumen gagal diunggah.'));
    } finally {
      setBusy(false);
    }
  };

  const download = async (doc: MosqueDocumentView) => {
    setOpening(doc.id);
    try {
      const link = await getMosqueDocumentLink(mosque.id, doc.id);
      window.open(link.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      showToast(apiErrorMessage(error, 'Tautan dokumen gagal dibuat.'));
    } finally {
      setOpening(null);
    }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200">
        <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
        <span>
          Dokumen verifikasi disimpan di penyimpanan privat dan diperiksa pemindai malware sebelum bisa diunduh atau ditinjau.
          Unduhan memakai tautan sementara yang berlaku dua menit dan hanya
          dibuat untuk pengurus masjid serta peninjau platform.
        </span>
      </div>

      {docs.error ? (
        <ApiErrorPanel error={docs.error} onRetry={docs.reload} />
      ) : !docs.data ? (
        <LoadingPanel label="Memuat dokumen..." />
      ) : docs.data.length === 0 ? (
        <EmptyPanel title="Belum ada dokumen verifikasi yang diunggah." />
      ) : (
        <div className="space-y-2.5">
          {docs.data.map((doc) => (
            <div
              key={doc.id}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 shadow-xs"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{DOCUMENT_TYPE_LABELS[doc.document_type]}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                    {doc.original_filename} • {sizeLabel(doc.file_size_bytes)} • {formatDate(doc.created_at)}
                  </p>
                  <div className="mt-1">
                    <ReviewBadge doc={doc} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void download(doc)}
                disabled={opening === doc.id || doc.scan_status !== 'clean'}
                aria-label={
                  doc.scan_status === 'clean'
                    ? `Unduh ${doc.original_filename}`
                    : `${doc.original_filename} belum bisa diunduh sebelum lolos pemeriksaan keamanan`
                }
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 disabled:opacity-60"
              >
                <Download className="w-4 h-4 text-[#102F60] dark:text-white" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setUploadOpen(true)}
        className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        Unggah Dokumen Baru
      </button>

      {uploadOpen && (
        <div role="dialog" aria-modal="true" aria-label="Unggah dokumen verifikasi" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={submit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Unggah Dokumen Verifikasi</h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                aria-label="Tutup"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="doc-type" className="block text-xs font-bold mb-1">
                Jenis Dokumen
              </label>
              <select
                id="doc-type"
                value={docType}
                onChange={(e) => setDocType(e.target.value as MosqueDocumentType)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                {(Object.keys(DOCUMENT_TYPE_LABELS) as MosqueDocumentType[]).map((t) => (
                  <option key={t} value={t}>
                    {DOCUMENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="doc-file" className="block text-xs font-bold mb-1">
                Berkas (PDF, JPG, PNG, WebP; maks. 10 MB) *
              </label>
              <input
                id="doc-file"
                type="file"
                required
                accept={DOCUMENT_UPLOAD_TYPES.join(',')}
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm file:mr-3 file:min-h-[40px] file:px-3 file:rounded-xl file:border-0 file:bg-[#102F60] file:text-white file:text-xs file:font-bold"
              />
            </div>
            {formError && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                {formError}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold disabled:opacity-60"
            >
              {busy ? 'Mengunggah...' : 'Unggah Dokumen'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function MosqueDocumentsPage() {
  return (
    <MosqueShell title="Dokumen Masjid" showBack>
      <WithMosque>{(mosque) => <DocumentsBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
