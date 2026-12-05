'use client';

import { useApp } from '@/lib/store/AppContext';
import type { IspDocument } from '@/packages/schemas';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const REGION_OPTIONS = [
  'Jawa Barat',
  'DKI Jakarta',
  'Banten',
  'Jawa Tengah',
  'Jawa Timur',
  'DI Yogyakarta',
];

const INITIAL_DOCS: IspDocument[] = [
  {
    id: 'doc-nib',
    title: 'NIB / SIUP',
    subtitle: 'PDF (maks. 5 MB)',
    fileName: 'NIB_PT_Nusantara_Internet.pdf',
    fileSize: '1.2 MB',
    required: true,
    uploaded: true,
    verified: false,
  },
  {
    id: 'doc-akta',
    title: 'Akta Perusahaan',
    subtitle: 'PDF (maks. 5 MB)',
    fileName: 'Akta_Pendirian_PT.pdf',
    fileSize: '2.4 MB',
    required: true,
    uploaded: true,
    verified: false,
  },
  {
    id: 'doc-izin',
    title: 'Sertifikat ISP / Izin Operasional',
    subtitle: 'PDF (maks. 5 MB)',
    fileName: 'Izin_Penyelenggaraan_Jasa_ISP.pdf',
    fileSize: '1.6 MB',
    required: true,
    uploaded: true,
    verified: false,
  },
  {
    id: 'doc-profil',
    title: 'Profil Perusahaan',
    subtitle: 'PDF (opsional)',
    fileName: '',
    fileSize: '-',
    required: false,
    uploaded: false,
    verified: false,
  },
];

export default function IspRegisterPage() {
  const router = useRouter();
  const { registerIspPartner, showToast } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [companyName, setCompanyName] = useState('PT Nusantara Internet');
  const [businessType, setBusinessType] = useState('Perseroan Terbatas (PT)');
  const [nibNumber, setNibNumber] = useState('8120301234567');
  const [email, setEmail] = useState('cs@nusantarainet.co.id');

  const [documents, setDocuments] = useState<IspDocument[]>(INITIAL_DOCS);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [coverageRegions, setCoverageRegions] = useState<string[]>(['Jawa Barat', 'DKI Jakarta']);
  const [regionToAdd, setRegionToAdd] = useState('Banten');
  const [serviceTypes, setServiceTypes] = useState<string[]>([
    'Internet Rumah (FTTH)',
    'Internet Wireless (FWA)',
  ]);
  const [monthlyCapacityLabel, setMonthlyCapacityLabel] = useState('1.000 – 5.000 pelanggan');

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;

  const attachSampleDoc = (id: string) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              uploaded: true,
              fileName: `${d.title.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`,
              fileSize: '1.4 MB',
            }
          : d
      )
    );
    showToast('Dokumen PDF contoh berhasil dilampirkan.');
    setActiveDocId(null);
  };

  const handleFileInput = (id: string, fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    const sizeMb = Math.max(0.1, file.size / (1024 * 1024)).toFixed(1);
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              uploaded: true,
              fileName: file.name,
              fileSize: `${sizeMb} MB`,
            }
          : d
      )
    );
    showToast(`File "${file.name}" berhasil diunggah.`);
    setActiveDocId(null);
  };

  const removeDocFile = (id: string) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              uploaded: false,
              fileName: '',
              fileSize: '-',
            }
          : d
      )
    );
    showToast('Lampiran dokumen dihapus.');
    setActiveDocId(null);
  };

  const toggleServiceType = (label: string) => {
    setServiceTypes((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleAddRegion = (val: string) => {
    if (val && !coverageRegions.includes(val)) {
      setCoverageRegions((prev) => [...prev, val]);
    }
  };

  const handleSubmitRegistration = () => {
    registerIspPartner({
      companyName: companyName.trim(),
      businessType,
      nibNumber: nibNumber.trim(),
      email: email.trim(),
      coverageRegions,
      serviceTypes,
      monthlyCapacityLabel,
      documents,
    });
    router.push('/partner/verification');
  };

  const requiredDocsComplete = documents.filter((d) => d.required).every((d) => d.uploaded);

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] text-[#172033] dark:text-slate-100 py-6 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/partner/login"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#102F60] dark:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Registrasi Mitra ISP
          </Link>
          <span className="text-xs font-semibold text-[#5B6474] dark:text-slate-400">
            Langkah {step} / 4
          </span>
        </div>

        {/* 4-Step Progress Bar (Screens 03-06) */}
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
          <div className="flex items-center justify-between gap-2">
            {[1, 2, 3, 4].map((num, idx) => (
              <div key={num} className="flex-1 flex items-center">
                <div
                  className={`w-8 h-8 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                    step >= num
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#E2E8F0] dark:bg-[#0F1F3A] text-[#5B6474] dark:text-slate-400'
                  }`}
                >
                  {step > num ? <CheckCircle2 className="w-4 h-4" /> : num}
                </div>
                {idx < 3 && (
                  <div
                    className={`h-0.5 flex-1 mx-1.5 ${
                      step > num ? 'bg-[#15803D]' : 'bg-[#E2E8F0] dark:bg-[#1E3A5F]'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step 1: Data Perusahaan (Screen 03) */}
        {step === 1 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h1 className="text-base font-extrabold text-[#102F60] dark:text-white">Data Perusahaan</h1>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Nama Perusahaan ISP *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Jenis Badan Usaha *</label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value="Perseroan Terbatas (PT)">Perseroan Terbatas (PT)</option>
                <option value="Commanditaire Vennootschap (CV)">Commanditaire Vennootschap (CV)</option>
                <option value="Koperasi Jasa Telekomunikasi">Koperasi Jasa Telekomunikasi</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">NIB / Nomor Izin Usaha *</label>
              <input
                type="text"
                required
                value={nibNumber}
                onChange={(e) => setNibNumber(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Email Perusahaan *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!companyName.trim() || !nibNumber.trim() || !email.trim()}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              Lanjutkan
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Unggah Dokumen (Screen 04) */}
        {step === 2 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h1 className="text-base font-extrabold text-[#102F60] dark:text-white">Unggah Dokumen</h1>

            <div className="space-y-3">
              {documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setActiveDocId(doc.id)}
                  className="w-full text-left rounded-2xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3.5 flex items-center justify-between gap-3 hover:border-[#15803D] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{doc.title}</p>
                      <p className="text-xs text-[#5B6474] dark:text-slate-400 truncate">
                        {doc.uploaded ? `${doc.fileName} • ${doc.fileSize}` : doc.subtitle}
                      </p>
                    </div>
                  </div>
                  {doc.uploaded ? (
                    <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0" />
                  ) : (
                    <UploadCloud className="w-5 h-5 text-[#5B6474] shrink-0" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                disabled={!requiredDocsComplete}
                className="flex-1 min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                Lanjutkan
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Cakupan Layanan (Screen 05) */}
        {step === 3 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h1 className="text-base font-extrabold text-[#102F60] dark:text-white">Cakupan Layanan</h1>

            <div className="space-y-2">
              <label className="text-xs font-bold block">Pilih Wilayah Layanan *</label>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 flex flex-wrap gap-2">
                {coverageRegions.map((reg) => (
                  <span
                    key={reg}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EBF5FB] dark:bg-[#142646] text-[#102F60] dark:text-[#56B8E8] text-xs font-bold"
                  >
                    {reg}
                    <button
                      type="button"
                      onClick={() =>
                        setCoverageRegions((prev) => prev.filter((item) => item !== reg))
                      }
                      aria-label={`Hapus ${reg}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <select
                  value={regionToAdd}
                  onChange={(e) => setRegionToAdd(e.target.value)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold"
                >
                  {REGION_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleAddRegion(regionToAdd)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold"
                >
                  + Wilayah
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold block">Jenis Layanan</label>
              <div className="space-y-2 text-sm">
                {[
                  'Internet Rumah (FTTH)',
                  'Internet Bisnis / Institusi',
                  'Internet Wireless (FWA)',
                  'Lainnya',
                ].map((srv) => (
                  <label key={srv} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={serviceTypes.includes(srv)}
                      onChange={() => toggleServiceType(srv)}
                      className="w-4 h-4 accent-[#15803D] rounded"
                    />
                    <span>{srv}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Estimasi Kapasitas Bulanan</label>
              <select
                value={monthlyCapacityLabel}
                onChange={(e) => setMonthlyCapacityLabel(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value="500 – 1.000 pelanggan">500 – 1.000 pelanggan</option>
                <option value="1.000 – 5.000 pelanggan">1.000 – 5.000 pelanggan</option>
                <option value="> 5.000 pelanggan">&gt; 5.000 pelanggan</option>
              </select>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                Cakupan bersifat indikatif hingga validasi kelayakan per alamat rumah tangga selesai.
              </p>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                disabled={coverageRegions.length === 0 || serviceTypes.length === 0}
                className="flex-1 min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                Lanjutkan
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Konfirmasi & Kirim (Screen 06) */}
        {step === 4 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
            <h1 className="text-base font-extrabold text-[#102F60] dark:text-white">Konfirmasi &amp; Kirim</h1>

            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 text-xs">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
                <Building2 className="w-5 h-5 text-[#15803D]" />
                <div>
                  <p className="font-extrabold text-sm text-[#102F60] dark:text-white">{companyName}</p>
                  <p className="text-[#5B6474] dark:text-slate-400">{businessType}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">NIB</span>
                <span className="col-span-2 font-bold tabular-nums">: {nibNumber}</span>
                <span className="text-[#5B6474] dark:text-slate-400">Cakupan</span>
                <span className="col-span-2 font-bold">: {coverageRegions.join(', ')}</span>
                <span className="text-[#5B6474] dark:text-slate-400">Layanan</span>
                <span className="col-span-2 font-bold">: {serviceTypes.join(', ')}</span>
                <span className="text-[#5B6474] dark:text-slate-400">Dokumen</span>
                <span className="col-span-2 font-bold">
                  : {documents.filter((d) => d.uploaded).length} dokumen terunggah
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <span>
                Pastikan semua data sudah benar. Tim kami akan melakukan verifikasi maksimal 3 x 24 jam.
              </span>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSubmitRegistration}
                className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold"
              >
                Kirim Pendaftaran
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
              >
                Kembali
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Unggah & Pratinjau Dokumen (Screen 04) */}
      {activeDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-[#102F60] dark:text-white">
                  {activeDoc.title}
                </h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">
                  {activeDoc.required ? 'Dokumen Wajib' : 'Dokumen Opsional'} • {activeDoc.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDocId(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 space-y-2 text-xs">
              <p className="font-bold text-[#102F60] dark:text-white">Status Berkas Saat Ini</p>
              {activeDoc.uploaded ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#15803D] dark:text-emerald-400 font-semibold truncate">
                    {activeDoc.fileName} ({activeDoc.fileSize})
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                </div>
              ) : (
                <p className="text-[#5B6474] dark:text-slate-400">Belum ada berkas PDF diunggah.</p>
              )}
            </div>

            <label className="w-full min-h-[46px] rounded-xl border-2 border-dashed border-[#15803D] bg-[#ECFDF5]/60 dark:bg-emerald-950/30 text-[#15803D] dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer px-4">
              <UploadCloud className="w-4 h-4" />
              <span>Pilih File PDF dari Perangkat</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => handleFileInput(activeDoc.id, e.target.files)}
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => attachSampleDoc(activeDoc.id)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold px-3"
              >
                Gunakan Dokumen Contoh
              </button>
              {activeDoc.uploaded && (
                <button
                  type="button"
                  onClick={() => removeDocFile(activeDoc.id)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-800 text-[#B91C1C] dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
