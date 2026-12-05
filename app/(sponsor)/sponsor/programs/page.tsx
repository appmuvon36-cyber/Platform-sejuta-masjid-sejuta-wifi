'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { SponsorProgramType, SponsorSupportForm } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { ChevronRight, PlusCircle } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function SponsorProgramsPage() {
  const { sponsorPrograms, createSponsorProgram } = useApp();
  const [tab, setTab] = useState<'ALL' | 'AKTIF' | 'SELESAI'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('Dukungan WiFi Ramadhan 2027');
  const [programType, setProgramType] = useState<SponsorProgramType>('Penyediaan WiFi Masjid');
  const [supportForm, setSupportForm] = useState<SponsorSupportForm>('Pendanaan (Biaya Program)');
  const [fundingAmountIdr, setFundingAmountIdr] = useState(75000000);
  const [targetMosques, setTargetMosques] = useState(5);

  const filtered = sponsorPrograms.filter((p) => {
    if (tab === 'AKTIF') return p.status === 'AKTIF' || p.status === 'MENUNGGU_VERIFIKASI';
    if (tab === 'SELESAI') return p.status === 'SELESAI';
    return true;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createSponsorProgram({
      title,
      programType,
      supportForm,
      fundingAmountIdr,
      targetMosques,
      periodStart: '1 Nov 2026',
      periodEnd: '30 Apr 2027',
    });
    setModalOpen(false);
  };

  return (
    <SponsorShell title="Program Saya" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'ALL', label: `Semua (${sponsorPrograms.length})` },
              {
                id: 'AKTIF',
                label: `Aktif (${sponsorPrograms.filter((p) => p.status !== 'SELESAI').length})`,
              },
              {
                id: 'SELESAI',
                label: `Selesai (${sponsorPrograms.filter((p) => p.status === 'SELESAI').length})`,
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'ALL' | 'AKTIF' | 'SELESAI')}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition ${
                  tab === t.id
                    ? 'bg-[#15803D] text-white'
                    : 'text-[#5B6474] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#0F1F3A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            Ajukan Program Baru
          </button>
        </div>

        <div className="space-y-3">
          {filtered.map((prog) => (
            <Link
              key={prog.id}
              href={`/sponsor/programs/${prog.id}`}
              className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prog.imageUrl}
                    alt={prog.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-extrabold text-sm text-[#102F60] dark:text-white truncate">
                        {prog.title}
                      </p>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          prog.status === 'AKTIF'
                            ? 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300'
                            : prog.status === 'SELESAI'
                            ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {prog.status === 'AKTIF'
                          ? 'Aktif'
                          : prog.status === 'SELESAI'
                          ? 'Selesai'
                          : 'Menunggu Verifikasi'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      {prog.targetMosques} Masjid • {formatIdr(prog.fundingAmountIdr)}
                    </p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                      Periode: {prog.periodStart} – {prog.periodEnd}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      </div>

      <ModalCard
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Ajukan Program CSR Baru"
        subtitle="Dana terikat divalidasi terhadap anggaran komitmen sponsor."
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-bold">Nama Program</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold">Jenis Program</label>
            <select
              value={programType}
              onChange={(e) => setProgramType(e.target.value as SponsorProgramType)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            >
              <option value="Penyediaan WiFi Masjid">Penyediaan WiFi Masjid</option>
              <option value="Infrastruktur & Perangkat">Infrastruktur & Perangkat</option>
              <option value="Operasional Program">Operasional Program</option>
              <option value="Program Edukasi Digital">Program Edukasi Digital</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold">Bentuk Dukungan</label>
            <select
              value={supportForm}
              onChange={(e) => setSupportForm(e.target.value as SponsorSupportForm)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            >
              <option value="Pendanaan (Biaya Program)">Pendanaan (Biaya Program)</option>
              <option value="Barang / Perangkat">Barang / Perangkat</option>
              <option value="Layanan / In-Kind">Layanan / In-Kind</option>
              <option value="Kombinasi">Kombinasi</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold">Nilai Dukungan (Rp)</label>
              <input
                type="number"
                min={5000000}
                step={5000000}
                value={fundingAmountIdr}
                onChange={(e) => setFundingAmountIdr(Number(e.target.value) || 0)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">Target Masjid</label>
              <input
                type="number"
                min={1}
                max={100}
                value={targetMosques}
                onChange={(e) => setTargetMosques(Number(e.target.value) || 1)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm"
          >
            Ajukan Program
          </button>
        </form>
      </ModalCard>
    </SponsorShell>
  );
}
