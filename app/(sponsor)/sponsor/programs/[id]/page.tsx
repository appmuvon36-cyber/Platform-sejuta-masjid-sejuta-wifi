'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Building2, ChevronRight, FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

export default function SponsorProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { sponsorPrograms, mosques, renewSponsorProgram } = useApp();
  const program = sponsorPrograms.find((p) => p.id === id) || sponsorPrograms[0];
  const [docsOpen, setDocsOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [addMonths, setAddMonths] = useState(6);
  const [addFundingIdr, setAddFundingIdr] = useState(50000000);
  const [renewNote, setRenewNote] = useState('Lanjutkan subsidi layanan WiFi masjid untuk periode berikutnya.');

  const matchedMosques = mosques.filter((m) => program.matchedMosqueIds.includes(m.id));

  const handleRenewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    renewSponsorProgram(program.id, addMonths, addFundingIdr, renewNote.trim());
    setRenewOpen(false);
  };

  return (
    <SponsorShell title="Detail Program" showBack backHref="/sponsor/programs">
      <div className="space-y-4">
        <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xs">
          <div className="relative h-44 sm:h-52">
            <img
              src={program.imageUrl}
              alt={program.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#15803D] text-white text-xs font-bold shadow-md">
              {program.status === 'AKTIF'
                ? 'Aktif'
                : program.status === 'SELESAI'
                ? 'Selesai'
                : 'Menunggu Verifikasi'}
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
                {program.title}
              </h2>
              <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300 mt-0.5">
                {program.sponsorName} • {program.supportForm}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Periode</span>
                <span className="font-bold">
                  {program.periodStart} – {program.periodEnd}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Target</span>
                <span className="font-bold tabular-nums">
                  {program.targetMosques} Masjid / ±{program.estimatedHouseholds} RT
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Nilai Dukungan</span>
                <span className="font-bold tabular-nums">{formatIdr(program.fundingAmountIdr)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Realisasi Program</span>
                <span className="text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {program.realizationPct}%
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#15803D]"
                  style={{ width: `${program.realizationPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <Link
                href={`/sponsor/matching?programId=${program.id}`}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-3 hover:border-[#15803D]"
              >
                <span className="inline-flex items-center gap-2.5 text-xs font-bold text-[#102F60] dark:text-white">
                  <Building2 className="w-4 h-4 text-[#15803D]" />
                  Rincian Masjid ({program.targetMosques})
                </span>
                <ChevronRight className="w-4 h-4 text-[#5B6474]" />
              </Link>

              <button
                type="button"
                onClick={() => setDocsOpen(true)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-3 hover:border-[#15803D]"
              >
                <span className="inline-flex items-center gap-2.5 text-xs font-bold text-[#102F60] dark:text-white">
                  <FileText className="w-4 h-4 text-[#1769C2]" />
                  Dokumen &amp; Perjanjian
                </span>
                <ChevronRight className="w-4 h-4 text-[#5B6474]" />
              </button>

              <button
                type="button"
                onClick={() => setRenewOpen(true)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-3 hover:border-[#15803D]"
              >
                <span className="inline-flex items-center gap-2.5 text-xs font-bold text-[#15803D] dark:text-emerald-300">
                  <RefreshCw className="w-4 h-4" />
                  Perpanjang Dukungan (Renewal Pipeline)
                </span>
                <ChevronRight className="w-4 h-4 text-[#15803D]" />
              </button>
            </div>
          </div>
        </div>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2">
          <h3 className="text-xs font-extrabold text-[#102F60] dark:text-white">
            Masjid Terpasang Saat Ini ({matchedMosques.length})
          </h3>
          {matchedMosques.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {matchedMosques.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{m.name}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">
                      {m.city}, {m.province}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-[#15803D] shrink-0">Terhubung</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Belum ada masjid yang dialokasikan. Klik Rincian Masjid untuk memilih masjid prioritas.
            </p>
          )}
        </section>
      </div>

      <ModalCard
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        title="Dokumen & Perjanjian Kerja Sama"
        subtitle={program.agreementDocName}
        footer={
          <button
            type="button"
            onClick={() => setDocsOpen(false)}
            className="min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold"
          >
            Tutup
          </button>
        }
      >
        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">{program.restrictedFundsRule}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 text-xs space-y-1">
          <p className="font-bold">{program.agreementDocName}</p>
          <p className="text-[#5B6474] dark:text-slate-300">
            Status PKS: Disahkan oleh Super Admin &amp; Sponsor • Retensi Arsip 5 Tahun
          </p>
        </div>
      </ModalCard>

      <ModalCard
        open={renewOpen}
        onClose={() => setRenewOpen(false)}
        title="Perpanjang Dukungan Program (Renewal)"
        subtitle={program.title}
      >
        <form onSubmit={handleRenewSubmit} className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-[11px] leading-relaxed">
            Menjaga keberlanjutan WiFi masjid setelah masa kontrak 12 bulan berakhir melalui komitmen perpanjangan resmi.
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Durasi Perpanjangan</label>
              <select
                value={addMonths}
                onChange={(e) => setAddMonths(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value={6}>+6 Bulan</option>
                <option value={12}>+12 Bulan</option>
                <option value={24}>+24 Bulan</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Tambahan Dana (Rp)</label>
              <input
                type="number"
                min={5000000}
                step={5000000}
                value={addFundingIdr}
                onChange={(e) => setAddFundingIdr(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">Catatan Komitmen</label>
            <textarea
              rows={3}
              value={renewNote}
              onChange={(e) => setRenewNote(e.target.value)}
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm"
          >
            Ajukan Perpanjangan Dukungan
          </button>
        </form>
      </ModalCard>
    </SponsorShell>
  );
}
