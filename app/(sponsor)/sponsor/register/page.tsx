'use client';

import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { SponsorCategory, SponsorProgramType, SponsorSupportForm } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  HandHeart,
  Landmark,
  Laptop,
  Router,
  UploadCloud,
  Wifi,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SponsorRegisterPage() {
  const router = useRouter();
  const { registerSponsorOrg } = useApp();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  const [orgName, setOrgName] = useState('PT Nusantara Peduli');
  const [supportTypeLabel, setSupportTypeLabel] = useState('CSR Perusahaan');
  const [email, setEmail] = useState('csr@nusantarapeduli.co.id');
  const [phone, setPhone] = useState('0812 3456 7890');

  const [category, setCategory] = useState<SponsorCategory>('Perusahaan');
  const [legalDocName, setLegalDocName] = useState('NIB_Perusahaan.pdf');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const [programType, setProgramType] = useState<SponsorProgramType>('Penyediaan WiFi Masjid');
  const [supportForm, setSupportForm] = useState<SponsorSupportForm>('Pendanaan (Biaya Program)');
  const [estimatedAmount, setEstimatedAmount] = useState(100000000);
  const [targetMosques, setTargetMosques] = useState(10);
  const [agreed, setAgreed] = useState(true);

  const handleSubmit = () => {
    const created = registerSponsorOrg({
      name: orgName,
      category,
      supportTypeLabel,
      email,
      phone,
      legalDocName,
      initialProgramType: programType,
      supportForm,
      estimatedAmountIdr: estimatedAmount,
      targetMosques,
    });
    router.push(`/sponsor/programs/${created.id}`);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] py-6 px-4">
      <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 shadow-xl space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5) : router.push('/sponsor/login'))}
            aria-label="Kembali"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102F60] dark:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">
              {step === 5 ? 'Review & Pengajuan' : 'Registrasi Sponsor/CSR'}
            </h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Langkah {Math.min(step, 4)} dari 4 • Kemitraan Program WiFi Masjid
            </p>
          </div>
        </div>

        {/* Stepper (Screens 03–07) */}
        <div className="flex items-center justify-between gap-2 px-1">
          {[1, 2, 3, 4].map((num) => {
            const done = step > num;
            const active = step === num || (step === 5 && num === 4);
            return (
              <React.Fragment key={num}>
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition ${
                    done || active
                      ? 'bg-[#15803D] text-white'
                      : 'bg-slate-200 dark:bg-[#0F1F3A] text-[#5B6474] dark:text-slate-400'
                  }`}
                >
                  {num}
                </div>
                {num < 4 && (
                  <div
                    className={`flex-1 h-1 rounded-full ${
                      step > num ? 'bg-[#15803D]' : 'bg-slate-200 dark:bg-[#0F1F3A]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Step 1: Data Organisasi (Screen 03) */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Data Organisasi</h2>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">Nama Organisasi/Perusahaan *</label>
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">Jenis Dukungan *</label>
              <select
                value={supportTypeLabel}
                onChange={(e) => setSupportTypeLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value="CSR Perusahaan">CSR Perusahaan</option>
                <option value="Hibah Yayasan / Lembaga Sosial">Hibah Yayasan / Lembaga Sosial</option>
                <option value="Dukungan BUMN / Instansi">Dukungan BUMN / Instansi</option>
                <option value="Kolaborasi Komunitas">Kolaborasi Komunitas</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">Email Resmi *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">No. Kontak *</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm"
            >
              Lanjutkan →
            </button>
          </div>
        )}

        {/* Step 2: Profil & Legalitas (Screen 04) */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Profil &amp; Legalitas</h2>
            <div className="space-y-2">
              <p className="text-xs font-bold">Kategori Organisasi</p>
              {(
                ['Perusahaan', 'Yayasan / Lembaga Sosial', 'Pemerintah / BUMN', 'Komunitas / Lainnya'] as SponsorCategory[]
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-3 ${
                    category === cat
                      ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-emerald-950/30 text-[#15803D] dark:text-emerald-300'
                      : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      category === cat ? 'border-[#15803D]' : 'border-slate-400'
                    }`}
                  >
                    {category === cat && <span className="w-2 h-2 rounded-full bg-[#15803D]" />}
                  </span>
                  {cat}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold">Upload Legalitas</p>
              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="w-full rounded-2xl border border-[#15803D]/50 bg-[#ECFDF5]/60 dark:bg-emerald-950/20 p-3.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileCheck2 className="w-5 h-5 text-[#15803D] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{legalDocName}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-300">2,4 MB • Klik untuk ganti berkas</p>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep(3)}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm"
            >
              Lanjutkan →
            </button>
          </div>
        )}

        {/* Step 3: Program Dukungan (Screen 05) */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Program Dukungan</h2>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Pilih Program</p>
            <div className="space-y-2.5">
              {[
                {
                  type: 'Penyediaan WiFi Masjid' as SponsorProgramType,
                  desc: 'Dukungan instalasi & layanan internet di masjid',
                  icon: Wifi,
                },
                {
                  type: 'Infrastruktur & Perangkat' as SponsorProgramType,
                  desc: 'Router, access point, dan perangkat jaringan',
                  icon: Router,
                },
                {
                  type: 'Operasional Program' as SponsorProgramType,
                  desc: 'Dukungan biaya operasional & koordinasi wilayah',
                  icon: Landmark,
                },
                {
                  type: 'Program Edukasi Digital' as SponsorProgramType,
                  desc: 'Pelatihan dan literasi digital jamaah & pengurus',
                  icon: Laptop,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = programType === opt.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setProgramType(opt.type)}
                    className={`w-full rounded-2xl border p-3.5 text-left flex items-start gap-3 transition ${
                      active
                        ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-emerald-950/40'
                        : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#0F1F3A] text-[#15803D] flex items-center justify-center shrink-0 shadow-xs">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#102F60] dark:text-white">{opt.type}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-300 mt-0.5">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm"
            >
              Lanjutkan →
            </button>
          </div>
        )}

        {/* Step 4: Detail & Estimasi (Screen 06) */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Detail &amp; Estimasi</h2>
            <div className="space-y-2">
              <p className="text-xs font-bold">Bentuk Dukungan</p>
              {(
                ['Pendanaan (Biaya Program)', 'Barang / Perangkat', 'Layanan / In-Kind', 'Kombinasi'] as SponsorSupportForm[]
              ).map((form) => (
                <button
                  key={form}
                  type="button"
                  onClick={() => setSupportForm(form)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-3 ${
                    supportForm === form
                      ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-emerald-950/30 text-[#15803D] dark:text-emerald-300'
                      : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      supportForm === form ? 'border-[#15803D]' : 'border-slate-400'
                    }`}
                  >
                    {supportForm === form && <span className="w-2 h-2 rounded-full bg-[#15803D]" />}
                  </span>
                  {form}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">Estimasi Nilai Dukungan (IDR)</label>
              <input
                type="number"
                min={5000000}
                step={5000000}
                value={estimatedAmount}
                onChange={(e) => setEstimatedAmount(Number(e.target.value) || 0)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-bold tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">Target Dampak (Opsional)</label>
              <select
                value={targetMosques}
                onChange={(e) => setTargetMosques(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value={5}>5 Masjid (±125 Rumah Tangga)</option>
                <option value={10}>10 Masjid (±250 Rumah Tangga)</option>
                <option value={25}>25 Masjid (±625 Rumah Tangga)</option>
                <option value={50}>50 Masjid (±1.250 Rumah Tangga)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setStep(5)}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm"
            >
              Lanjutkan →
            </button>
          </div>
        )}

        {/* Step 5: Review & Pengajuan (Screen 07) */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
                <HandHeart className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#15803D] dark:text-emerald-300">Program CSR</p>
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{programType}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-300">Organisasi</span>
                <span className="font-bold text-right">{orgName}</span>
              </div>
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-300">Jenis Dukungan</span>
                <span className="font-bold text-right">{supportForm}</span>
              </div>
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-300">Estimasi Nilai</span>
                <span className="font-bold text-right tabular-nums">{formatIdr(estimatedAmount)}</span>
              </div>
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-300">Target</span>
                <span className="font-bold text-right tabular-nums">
                  {targetMosques} Masjid (±{targetMosques * 25} RT)
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#5B6474] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#15803D]"
              />
              <span>
                Saya menyatakan bahwa data yang diisi benar, sesuai dana terikat (restricted funds), dan dapat dipertanggungjawabkan.
              </span>
            </label>

            <button
              type="button"
              disabled={!agreed}
              onClick={handleSubmit}
              className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-sm"
            >
              Ajukan Program
            </button>
          </div>
        )}

        <div className="text-center pt-1">
          <Link href="/sponsor/login" className="text-xs font-semibold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
            Sudah memiliki akun? Masuk di sini
          </Link>
        </div>
      </div>

      <ModalCard
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Unggah Dokumen Legalitas Organisasi"
        subtitle="Format PDF/JPG, maksimal 5 MB."
        footer={
          <button
            type="button"
            onClick={() => setUploadModalOpen(false)}
            className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold"
          >
            Simpan Berkas
          </button>
        }
      >
        <div className="space-y-3">
          <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-[#E2E8F0] dark:border-[#1E3A5F] rounded-2xl cursor-pointer hover:border-[#15803D]">
            <UploadCloud className="w-7 h-7 text-[#15803D] mb-2" />
            <span className="text-xs font-bold">Pilih Berkas NIB / Akta Pendirian</span>
            <input
              type="file"
              accept=".pdf,.jpg,.png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setLegalDocName(file.name);
              }}
            />
          </label>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Berkas terpilih: <strong>{legalDocName}</strong>
          </p>
        </div>
      </ModalCard>
    </div>
  );
}
