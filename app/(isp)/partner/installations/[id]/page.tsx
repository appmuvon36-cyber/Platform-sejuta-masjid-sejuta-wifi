'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import type { IspJobStage } from '@/packages/schemas';
import { CheckCircle2, Circle, Plus, ShieldCheck, Star, Upload, X } from 'lucide-react';
import { use, useState } from 'react';

const STAGE_OPTIONS: Array<{ value: IspJobStage; label: string }> = [
  { value: 'VERIFIKASI_PENUGASAN', label: 'Verifikasi Penugasan' },
  { value: 'SURVEY_LOKASI', label: 'Survei Lokasi' },
  { value: 'PERSIAPAN_INSTALASI', label: 'Persiapan Instalasi' },
  { value: 'INSTALASI_PERANGKAT', label: 'Instalasi Perangkat' },
  { value: 'UJI_COBA_AKTIVASI', label: 'Uji Coba & Aktivasi' },
  { value: 'LAYANAN_AKTIF', label: 'Layanan Aktif (12 Bulan)' },
];

const SAMPLE_EVIDENCE_URLS = [
  { title: 'Dokumentasi Perangkat & ODP', url: '/images/mosque_al_ikhlas.jpg' },
  { title: 'Titik Akses WiFi Area Masjid', url: '/images/community_mosque_study.jpg' },
  { title: 'Hasil Speedtest & Aktivasi', url: '/images/hero_mosque_bogor.jpg' },
];

export default function IspInstallationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ispJobs, updateIspJobStage, showToast } = useApp();
  const job = ispJobs.find((j) => j.id === id) || ispJobs[0];

  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [selectedStage, setSelectedStage] = useState<IspJobStage>(job?.stage || 'PERSIAPAN_INSTALASI');
  const [notes, setNotes] = useState(job?.developmentNotes || '');
  const [pendingEvidenceTitle, setPendingEvidenceTitle] = useState('Foto Instalasi Perangkat Router');
  const [pendingEvidenceUrl, setPendingEvidenceUrl] = useState('/images/mosque_al_ikhlas.jpg');
  const [attachNewPhoto, setAttachNewPhoto] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  if (!job) {
    return (
      <IspShell title="Progres Instalasi" showBack backHref="/partner/installations">
        <div className="rounded-2xl bg-white dark:bg-[#142646] p-6 text-center text-sm">
          Data instalasi tidak ditemukan.
        </div>
      </IspShell>
    );
  }

  const handleOpenUpdate = () => {
    setSelectedStage(job.stage);
    setNotes(job.developmentNotes);
    setAttachNewPhoto(false);
    setUpdateModalOpen(true);
  };

  const handleSaveUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    updateIspJobStage(
      job.id,
      selectedStage,
      notes.trim() || 'Pembaruan progres instalasi oleh teknisi ISP.',
      attachNewPhoto
        ? { title: pendingEvidenceTitle, imageUrl: pendingEvidenceUrl }
        : undefined
    );
    setUpdateModalOpen(false);
  };

  return (
    <IspShell title="Progres Instalasi" showBack backHref="/partner/installations">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Header Summary */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={job.imageUrl}
              alt={job.mosqueName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm sm:text-base text-[#102F60] dark:text-white truncate">
                {job.mosqueName}
              </h1>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                {job.city}, {job.province}
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums shrink-0">
            {job.progressPct}%
          </span>
        </section>

        {/* 6-Step Workflow Timeline (Screen 11) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-5 shadow-xs">
          <div className="space-y-4">
            {job.timeline.map((step, idx) => (
              <div key={step.stage} className="flex items-start gap-3.5 relative">
                {idx < job.timeline.length - 1 && (
                  <div
                    className={`absolute left-[13px] top-8 bottom-[-18px] w-0.5 ${
                      step.done ? 'bg-[#15803D]' : 'bg-[#E2E8F0] dark:bg-[#1E3A5F]'
                    }`}
                  />
                )}
                <div className="relative z-10 shrink-0 mt-0.5">
                  {step.done ? (
                    <CheckCircle2 className="w-7 h-7 text-[#15803D] bg-white dark:bg-[#142646] rounded-full" />
                  ) : step.active ? (
                    <div className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-950/60 border-2 border-[#F59E0B] flex items-center justify-center">
                      <Star className="w-3.5 h-3.5 text-[#B45309] fill-[#F59E0B]" />
                    </div>
                  ) : (
                    <Circle className="w-7 h-7 text-slate-300 dark:text-slate-600 bg-white dark:bg-[#142646] rounded-full" />
                  )}
                </div>
                <div className="pb-2">
                  <p className="font-bold text-sm text-[#102F60] dark:text-white">{step.label}</p>
                  <p
                    className={`text-xs mt-0.5 ${
                      step.active
                        ? 'text-[#B45309] dark:text-amber-300 font-semibold'
                        : 'text-[#5B6474] dark:text-slate-400'
                    }`}
                  >
                    {step.timestamp || '—'}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleOpenUpdate}
            className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
          >
            Update Tahap
          </button>
        </section>

        {/* Catatan & Dokumentasi Bukti Kerja (Screen 12 preview) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-[#102F60] dark:text-white">
              Catatan &amp; Bukti Dokumentasi ({job.evidenceFiles.length})
            </h2>
            <button
              type="button"
              onClick={handleOpenUpdate}
              className="text-xs font-bold text-[#15803D] dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" />
              Tambah Foto
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs leading-relaxed">
            {job.developmentNotes}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {job.evidenceFiles.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setPreviewUrl(ev.imageUrl)}
                className="group relative rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] aspect-[4/3]"
              >
                <img
                  src={ev.imageUrl}
                  alt={ev.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition"
                />
                <span className="absolute inset-x-0 bottom-0 bg-slate-950/75 text-white text-[10px] font-semibold px-2 py-1 truncate">
                  {ev.title}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleOpenUpdate}
              className="rounded-xl border-2 border-dashed border-[#E2E8F0] dark:border-[#1E3A5F] aspect-[4/3] flex flex-col items-center justify-center gap-1 text-xs font-semibold text-[#5B6474] hover:border-[#15803D] hover:text-[#15803D]"
            >
              <Plus className="w-5 h-5" />
              Unggah Foto
            </button>
          </div>

          <p className="text-[11px] text-[#5B6474] dark:text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            Hindari memotret wajah jamaah/warga atau area pribadi saat mengunggah bukti instalasi teknis.
          </p>
        </section>
      </div>

      {/* Modal Update Instalasi (Screen 12) */}
      {updateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Update Instalasi</h2>
              <button type="button" onClick={() => setUpdateModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUpdate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Tahap Saat Ini *</label>
                <select
                  value={selectedStage}
                  onChange={(e) => setSelectedStage(e.target.value as IspJobStage)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-semibold"
                >
                  {STAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Catatan Perkembangan</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Perangkat dan material sudah disiapkan. Instalasi dijadwalkan pada..."
                  className="w-full p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold block">Unggah Dokumentasi</label>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {job.evidenceFiles.map((ev) => (
                    <div key={ev.id} className="relative w-20 h-16 rounded-lg overflow-hidden shrink-0 border border-[#E2E8F0]">
                      <img src={ev.imageUrl} alt={ev.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                  ))}
                  {attachNewPhoto && (
                    <div className="relative w-20 h-16 rounded-lg overflow-hidden shrink-0 border-2 border-[#15803D]">
                      <img src={pendingEvidenceUrl} alt={pendingEvidenceTitle} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAttachNewPhoto(false)}
                        aria-label="Hapus foto lampiran"
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/80 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const next = SAMPLE_EVIDENCE_URLS[job.evidenceFiles.length % SAMPLE_EVIDENCE_URLS.length];
                      setPendingEvidenceTitle(next.title);
                      setPendingEvidenceUrl(next.url);
                      setAttachNewPhoto(true);
                      showToast('Foto bukti teknis ditambahkan ke antrean simpan.');
                    }}
                    className="w-20 h-16 rounded-lg border-2 border-dashed border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-col items-center justify-center shrink-0 hover:border-[#15803D] text-[10px] font-semibold text-[#5B6474] gap-0.5"
                    aria-label="Tambah dokumentasi contoh"
                  >
                    <Plus className="w-4 h-4 text-[#5B6474]" />
                    Contoh
                  </button>
                  <label
                    className="w-20 h-16 rounded-lg border-2 border-dashed border-[#15803D] bg-[#ECFDF5]/50 dark:bg-emerald-950/30 flex flex-col items-center justify-center shrink-0 cursor-pointer text-[10px] font-bold text-[#15803D] dark:text-emerald-400 gap-0.5"
                    aria-label="Pilih foto dari perangkat"
                  >
                    <Upload className="w-4 h-4" />
                    Unggah
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setPendingEvidenceTitle(file.name.replace(/\.[^.]+$/, ''));
                            setPendingEvidenceUrl(reader.result);
                            setAttachNewPhoto(true);
                            showToast(`Foto "${file.name}" siap dilampirkan.`);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">JPG/PNG, maks. 5 MB per file</p>
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold"
              >
                Simpan Update
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Preview Evidence Modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div className="relative max-w-lg w-full rounded-2xl overflow-hidden bg-black">
            <img src={previewUrl} alt="Pratinjau Dokumentasi" referrerPolicy="no-referrer" className="w-full max-h-[80vh] object-contain" />
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </IspShell>
  );
}
