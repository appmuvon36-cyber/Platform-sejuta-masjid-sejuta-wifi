'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Image as ImageIcon,
  Link2,
  MapPin,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const BANNER_OPTIONS = [
  { label: 'Banner Masjid Al-Ikhlas', url: '/images/mosque_al_ikhlas.jpg' },
  { label: 'Masjid Agung Bogor', url: '/images/hero_mosque_bogor.jpg' },
  { label: 'Kajian Komunitas Masjid', url: '/images/community_mosque_study.jpg' },
  { label: 'Masjid Jami At-Taqwa', url: '/images/mosque_at_taqwa.jpg' },
  { label: 'Masjid Nurul Huda', url: '/images/mosque_nurul_huda.jpg' },
];

export default function CampaignCreatePage() {
  const { mosques, createCampaign } = useApp();
  const approvedMosques = mosques.filter((m) => m.verificationStatus === 'APPROVED');
  const selectableMosques = approvedMosques.length > 0 ? approvedMosques : mosques;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mosqueId, setMosqueId] = useState<string>(selectableMosques[0]?.id || 'mosque-al-ikhlas');
  const selectedMosque = mosques.find((m) => m.id === mosqueId) || selectableMosques[0];

  const [title, setTitle] = useState(`Sejuta Masjid Sejuta WiFi – ${selectedMosque?.name || 'Masjid Al-Ikhlas'}`);
  const [periodStart, setPeriodStart] = useState('2026-10-01');
  const [periodEnd, setPeriodEnd] = useState('2026-12-31');
  const [targetValidInterests, setTargetValidInterests] = useState<number>(25);
  const [targetChangeReason, setTargetChangeReason] = useState('');

  const [bannerUrl, setBannerUrl] = useState<string>(selectedMosque?.imageUrl || '/images/mosque_al_ikhlas.jpg');
  const [description, setDescription] = useState(
    'Program gotong royong penyediaan Free WiFi untuk masjid selama 12 bulan melalui partisipasi 25 rumah tangga sekitar yang mendaftarkan minat berlangganan internet rumah berbayar (transaksi & pemasangan WiFi rumah diproses di luar platform setelah dihubungi Super Admin).'
  );
  const [materials, setMaterials] = useState<string[]>(['Poster Digital Masjid (A4)', 'Flyer Sosialisasi Warga']);
  const [sponsorName, setSponsorName] = useState('Kolaborasi Komunitas & Mitra ISP');

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [createdCampaignId, setCreatedCampaignId] = useState<string | null>(null);
  const [createdMode, setCreatedMode] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');

  const handleMosqueChange = (nextId: string) => {
    setMosqueId(nextId);
    const found = mosques.find((m) => m.id === nextId);
    if (found) {
      setTitle(`Sejuta Masjid Sejuta WiFi – ${found.name}`);
      setBannerUrl(found.imageUrl);
    }
  };

  const handleAddMaterial = (label: string) => {
    if (!materials.includes(label)) {
      setMaterials((prev) => [...prev, label]);
    }
  };

  const handleAddCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLinkLabel.trim()) return;
    handleAddMaterial(`Tautan: ${newLinkLabel.trim()}`);
    setNewLinkLabel('');
    setLinkModalOpen(false);
  };

  const handleFinalize = (publishImmediately: boolean) => {
    const created = createCampaign({
      mosqueId,
      title: title.trim() || `Kampanye WiFi ${selectedMosque?.name || 'Masjid'}`,
      description: description.trim(),
      periodStart,
      periodEnd,
      targetValidInterests,
      bannerUrl,
      materials,
      sponsorName: sponsorName.trim() || null,
      publishImmediately,
      targetChangeReason: targetValidInterests !== 25 ? targetChangeReason : undefined,
    });
    setCreatedCampaignId(created.id);
    setCreatedMode(publishImmediately ? 'PUBLISHED' : 'DRAFT');
    setStep(4);
  };

  return (
    <CampaignShell title="Buat Kampanye" showBack backHref="/campaign/list">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* 4-Step Wizard Indicator (Screens 05-07) */}
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
          <div className="flex items-center justify-between gap-2">
            {[
              { num: 1, label: 'Data Kampanye' },
              { num: 2, label: 'Materi & Info' },
              { num: 3, label: 'Review & Terbit' },
              { num: 4, label: 'Selesai' },
            ].map((item, idx) => {
              const done = step > item.num;
              const active = step === item.num;
              return (
                <div key={item.num} className="flex-1 flex items-center">
                  <div className="flex flex-col items-center text-center flex-1">
                    <div
                      className={`w-8 h-8 rounded-full text-xs font-extrabold flex items-center justify-center transition ${
                        done || active
                          ? 'bg-[#15803D] text-white'
                          : 'bg-[#E2E8F0] dark:bg-[#0F1F3A] text-[#5B6474] dark:text-slate-400'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : item.num}
                    </div>
                    <span
                      className={`text-[11px] font-semibold mt-1 ${
                        active ? 'text-[#102F60] dark:text-white' : 'text-[#5B6474] dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                  {idx < 3 && (
                    <div
                      className={`h-0.5 flex-1 -mt-4 mx-1 ${
                        step > item.num ? 'bg-[#15803D]' : 'bg-[#E2E8F0] dark:bg-[#1E3A5F]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 1: Data Kampanye (Screen 05) */}
        {step === 1 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h2 className="font-bold text-base text-[#102F60] dark:text-white">Data Kampanye</h2>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Masjid (Terverifikasi)
              </label>
              <select
                value={mosqueId}
                onChange={(e) => handleMosqueChange(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                {selectableMosques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.district}, {m.city}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Nama Kampanye
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Periode Kampanye
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className="w-full min-h-[46px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                  />
                </div>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="w-full min-h-[46px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Target Minat Rumah Tangga
              </label>
              <select
                value={targetValidInterests}
                onChange={(e) => setTargetValidInterests(Number(e.target.value))}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value={25}>25 Rumah Tangga (Standar Program)</option>
                <option value={30}>30 Rumah Tangga (Override Koordinator)</option>
                <option value={40}>40 Rumah Tangga (Override Wilayah Padat)</option>
              </select>
            </div>

            {targetValidInterests !== 25 && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#B45309] dark:text-amber-300 block">
                  Alasan Perubahan Target (Wajib Audit Log)
                </label>
                <input
                  type="text"
                  value={targetChangeReason}
                  onChange={(e) => setTargetChangeReason(e.target.value)}
                  placeholder="Contoh: Penyesuaian kapasitas ODP wilayah padat"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-[#0F1F3A] text-sm"
                />
              </div>
            )}

            <div className="rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <span>Target standar program adalah 25 rumah tangga per masjid yang terverifikasi unik.</span>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!title.trim() || (targetValidInterests !== 25 && !targetChangeReason.trim())}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              Lanjutkan
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Materi & Informasi (Screen 06) */}
        {step === 2 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h2 className="font-bold text-base text-[#102F60] dark:text-white">Materi &amp; Informasi</h2>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Banner Kampanye
              </label>
              <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] relative">
                <img
                  src={bannerUrl}
                  alt="Preview Banner Kampanye"
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-cover"
                />
                <div className="p-2.5 bg-slate-900/80 text-white text-xs flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                    <ImageIcon className="w-3.5 h-3.5 text-[#56B8E8]" />
                    {title}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {BANNER_OPTIONS.map((opt) => (
                  <button
                    key={opt.url}
                    type="button"
                    onClick={() => setBannerUrl(opt.url)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                      bannerUrl === opt.url
                        ? 'bg-[#102F60] text-white border-[#102F60]'
                        : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Deskripsi Kampanye
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Pengungkapan Sponsor / Skema Dukungan (Transparan)
              </label>
              <input
                type="text"
                value={sponsorName}
                onChange={(e) => setSponsorName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
                Materi Pendukung (Opsional)
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleAddMaterial(`Poster Cetak Masjid (${materials.length + 1}).pdf`)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#15803D]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#15803D]" />
                  + Upload Poster
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMaterial(`Flyer Rumah Tangga (${materials.length + 1}).pdf`)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#15803D]"
                >
                  <Plus className="w-3.5 h-3.5 text-[#1769C2]" />
                  + Upload Flyer
                </button>
                <button
                  type="button"
                  onClick={() => setLinkModalOpen(true)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#15803D]"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#102F60] dark:text-[#56B8E8]" />
                  + Tambah Link
                </button>
              </div>
              {materials.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {materials.map((mat) => (
                    <span
                      key={mat}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-800"
                    >
                      {mat}
                      <button
                        type="button"
                        onClick={() => setMaterials((prev) => prev.filter((item) => item !== mat))}
                        aria-label={`Hapus ${mat}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="sm:w-1/3 min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="sm:flex-1 min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                Lanjutkan
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Review & Publikasi (Screen 07) */}
        {step === 3 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h2 className="font-bold text-base text-[#102F60] dark:text-white">Review &amp; Publikasi</h2>

            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src={bannerUrl}
                  alt={selectedMosque?.name || title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#102F60] dark:text-white truncate">
                    {selectedMosque?.name}
                  </p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#1769C2]" />
                    {selectedMosque?.district}, {selectedMosque?.city}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                <div>
                  <p className="text-[#5B6474] dark:text-slate-400">Nama Kampanye</p>
                  <p className="font-bold text-[#102F60] dark:text-white mt-0.5">{title}</p>
                </div>
                <div>
                  <p className="text-[#5B6474] dark:text-slate-400">Periode</p>
                  <p className="font-bold text-[#102F60] dark:text-white mt-0.5 tabular-nums">
                    {periodStart} s/d {periodEnd}
                  </p>
                </div>
                <div>
                  <p className="text-[#5B6474] dark:text-slate-400">Target</p>
                  <p className="font-bold text-[#15803D] dark:text-emerald-400 mt-0.5 tabular-nums">
                    {targetValidInterests} Rumah Tangga
                  </p>
                </div>
                <div>
                  <p className="text-[#5B6474] dark:text-slate-400">Materi</p>
                  <p className="font-bold text-[#102F60] dark:text-white mt-0.5">
                    1 Banner, {materials.length} Materi Pendukung
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-[#172033] dark:text-slate-200 space-y-1">
              <p className="font-bold text-[#15803D] dark:text-emerald-400">Checklist Kepatuhan Program</p>
              <p>✓ Masjid berstatus disetujui dan siap menerima minat rumah tangga.</p>
              <p>✓ Tidak mengandung penggalangan donasi uang &amp; bukan kontrak otomatis warga.</p>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleFinalize(true)}
                className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold"
              >
                Publikasikan Kampanye
              </button>
              <button
                type="button"
                onClick={() => handleFinalize(false)}
                className="w-full min-h-[46px] rounded-xl border border-[#102F60] dark:border-[#56B8E8] text-[#102F60] dark:text-[#56B8E8] text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Simpan sebagai Draft
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full min-h-[40px] text-xs font-semibold text-[#5B6474] hover:underline"
              >
                Kembali ke Materi &amp; Informasi
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Selesai */}
        {step === 4 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-4 shadow-xs">
            <div className="w-16 h-16 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-[#102F60] dark:text-white">
                {createdMode === 'PUBLISHED' ? 'Kampanye Dipublikasikan!' : 'Draft Kampanye Disimpan'}
              </h2>
              <p className="text-xs text-[#5B6474] dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                {createdMode === 'PUBLISHED'
                  ? 'Kampanye sudah aktif mengumpulkan formulir minat 25 rumah tangga dan tercatat di audit log.'
                  : 'Anda dapat melengkapi detail dan mempublikasikannya kapan saja dari halaman detail kampanye.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              {createdCampaignId && (
                <Link
                  href={`/campaign/list/${createdCampaignId}`}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center"
                >
                  Lihat Detail Kampanye
                </Link>
              )}
              <Link
                href="/campaign/list"
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center justify-center"
              >
                Kembali ke Daftar Kampanye
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Modal Tambah Link Materi */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#102F60] dark:text-white">Tambah Tautan Materi Promosi</h3>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomLink} className="space-y-3">
              <input
                type="text"
                required
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                placeholder="Mis. Kit Media Sosial DKM (Drive)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold"
              >
                Tambahkan Materi
              </button>
            </form>
          </div>
        </div>
      )}
    </CampaignShell>
  );
}
