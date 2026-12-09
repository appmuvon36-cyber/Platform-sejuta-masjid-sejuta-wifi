'use client';

import { DOCUMENT_REVIEW, DOCUMENT_SCAN, PARTNER_DOCUMENT_TYPE } from '@/lib/api/ispLabels';
import { AdminShell } from '@/components/admin/AdminShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  approveIspApplication,
  getIspPartnerDocumentDownload,
  listIspApplications,
  listIspPartnerDocuments,
  rejectIspApplication,
  reviewIspPartnerDocument,
  startIspApplicationReview,
  type IspRegistryItem,
  type PartnerDocumentView,
} from '@sejuta/api-client';
import { Download, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

const STATUS: Record<IspRegistryItem['application_status'], string> = {
  draft: 'Draft',
  submitted: 'Terkirim',
  under_review: 'Dalam Review',
  changes_required: 'Perlu Perbaikan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  suspended: 'Ditangguhkan',
  terminated: 'Diakhiri',
};

export default function AdminIspPage() {
  const [applications, setApplications] = useState<IspRegistryItem[] | null>(null);
  const [selected, setSelected] = useState<IspRegistryItem | null>(null);
  const [documents, setDocuments] = useState<PartnerDocumentView[]>([]);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await listIspApplications({ limit: 100 });
      setError(null);
      setApplications(rows);
      if (selected) {
        const latest = rows.find((row) => row.id === selected.id);
        if (latest) {
          setSelected(latest);
          setDocuments(await listIspPartnerDocuments(latest.id));
        } else {
          setSelected(null);
          setDocuments([]);
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Antrean ISP tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [selected]);

  useEffect(() => {
    let active = true;
    listIspApplications({ limit: 100 })
      .then((rows) => {
        if (!active) return;
        setError(null);
        setApplications(rows);
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Antrean ISP tidak dapat dimuat.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectApplication = async (item: IspRegistryItem) => {
    setSelected(item);
    setDocumentError(null);
    setDocuments([]);
    try {
      setDocuments(await listIspPartnerDocuments(item.id));
    } catch (cause) {
      setDocumentError(cause instanceof Error ? cause.message : 'Dokumen tidak dapat dimuat.');
    }
  };

  const runAction = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setReason('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tindakan tidak dapat diselesaikan.');
    } finally {
      setBusy(false);
    }
  };

  const downloadDocument = async (documentId: string) => {
    if (!selected) return;
    try {
      const result = await getIspPartnerDocumentDownload(selected.id, documentId);
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (cause) {
      setDocumentError(cause instanceof Error ? cause.message : 'Tautan dokumen tidak dapat dibuat.');
    }
  };

  return (
    <AdminShell title="Verifikasi Mitra ISP" showBack backHref="/admin/dashboard">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4">
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Antrean Pendaftaran</h2>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">Data langsung dari FastAPI</p>
            </div>
            <button type="button" onClick={() => void refresh()} disabled={loading || busy} className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-2">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
            </button>
          </div>
          {error ? <ApiErrorPanel error={new Error(error)} onRetry={() => void refresh()} /> : null}
          {loading && !applications ? <LoadingPanel label="Memuat aplikasi ISP..." /> : null}
          {applications && applications.length === 0 ? (
            <p className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 text-xs text-[#5B6474] dark:text-slate-300">Belum ada aplikasi ISP yang menunggu proses.</p>
          ) : null}
          <div className="space-y-2">
            {applications?.map((item) => (
              <button key={item.id} type="button" onClick={() => void selectApplication(item)} className={`w-full text-left rounded-xl border p-3 space-y-2 ${selected?.id === item.id ? 'border-[#1769C2] bg-blue-50 dark:bg-blue-950/30' : 'border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F8FAFC] dark:bg-[#0F1F3A]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#102F60] dark:text-white">{item.organization_name}</span>
                  <span className="text-[10px] font-bold text-[#1769C2] dark:text-[#56B8E8]">{STATUS[item.application_status]}</span>
                </div>
                <div className="flex justify-between gap-2 text-[11px] text-[#5B6474] dark:text-slate-400">
                  <span>{item.partner_code ?? 'Kode mitra belum ditetapkan'}</span>
                  <span>{item.submitted_at ? new Date(item.submitted_at).toLocaleDateString('id-ID') : 'Belum dikirim'}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-4">
          {!selected ? (
            <div className="min-h-56 flex flex-col items-center justify-center text-center gap-2 text-[#5B6474] dark:text-slate-400">
              <ShieldCheck className="w-8 h-8" />
              <p className="text-sm font-bold">Pilih aplikasi ISP</p>
              <p className="text-xs">Dokumen dan tindakan review akan ditampilkan di sini.</p>
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">{selected.organization_name}</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">{selected.partner_code ?? selected.id} · {STATUS[selected.application_status]}</p>
                <p className="text-xs mt-2">Kontak utama: {selected.primary_contact ?? 'Tidak tersedia'}</p>
                <p className="text-xs">Referensi izin: {selected.license_reference ?? 'Tidak tersedia'}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                {selected.application_status === 'submitted' ? (
                  <button type="button" disabled={busy} onClick={() => void runAction(() => startIspApplicationReview(selected.id))} className="min-h-[40px] px-3 rounded-xl bg-[#1769C2] text-white text-xs font-bold disabled:opacity-50">Mulai Review</button>
                ) : null}
                {selected.application_status === 'under_review' ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => void runAction(() => approveIspApplication(selected.id, reason || undefined))} className="min-h-[40px] px-3 rounded-xl bg-[#15803D] text-white text-xs font-bold disabled:opacity-50">Setujui Mitra</button>
                    <button type="button" disabled={busy || reason.trim().length < 10} onClick={() => void runAction(() => rejectIspApplication(selected.id, reason.trim(), 'LEGAL_REVIEW_FAILED'))} className="min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-50">Tolak Aplikasi</button>
                  </>
                ) : null}
              </div>

              {selected.application_status === 'under_review' ? (
                <label className="block space-y-1">
                  <span className="text-xs font-bold">Catatan keputusan / alasan penolakan</span>
                  <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} rows={3} className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F8FAFC] dark:bg-[#0F1F3A] p-3 text-xs" />
                </label>
              ) : null}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Dokumen Legalitas</h3>
                  <span className="text-[11px] text-[#5B6474] dark:text-slate-400">{documents.length} dokumen</span>
                </div>
                {documentError ? <ApiErrorPanel error={new Error(documentError)} onRetry={() => void selectApplication(selected)} /> : null}
                {documents.map((document) => (
                  <div key={document.id} className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{PARTNER_DOCUMENT_TYPE[document.document_type] ?? document.document_type}</p>
                        <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">{document.original_filename}</p>
                      </div>
                      <span className="text-[10px] font-bold">{DOCUMENT_SCAN[document.scan_status] ?? document.scan_status} / {DOCUMENT_REVIEW[document.review_status] ?? document.review_status}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => void downloadDocument(document.id)} className="min-h-[34px] px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] text-[11px] font-bold inline-flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Buka Dokumen</button>
                      {document.review_status === 'pending' && selected.application_status === 'under_review' ? (
                        <>
                          <button type="button" disabled={busy || document.scan_status !== 'clean'} onClick={() => void runAction(() => reviewIspPartnerDocument(selected.id, document.id, { decision: 'approved', reason: 'Dokumen valid dan hasil pemindaian bersih.' }))} className="min-h-[34px] px-2.5 rounded-lg bg-[#15803D] text-white text-[11px] font-bold disabled:opacity-40">Setujui Dokumen</button>
                          <button type="button" disabled={busy} onClick={() => void runAction(() => reviewIspPartnerDocument(selected.id, document.id, { decision: 'rejected', reason: 'Dokumen memerlukan perbaikan atau tidak valid.' }))} className="min-h-[34px] px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold disabled:opacity-40">Tolak Dokumen</button>
                        </>
                      ) : null}
                    </div>
                    {document.scan_status !== 'clean' ? <p className="text-[10px] text-amber-700 dark:text-amber-300">Persetujuan dokumen dikunci sampai malware scan berstatus clean.</p> : null}
                  </div>
                ))}
                {documents.length === 0 && !documentError ? <p className="text-xs text-[#5B6474] dark:text-slate-400">Belum ada metadata dokumen untuk aplikasi ini.</p> : null}
              </div>
            </>
          )}
          {busy ? <p className="text-xs text-[#5B6474] inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Menyimpan keputusan…</p> : null}
        </section>
      </div>
    </AdminShell>
  );
}
