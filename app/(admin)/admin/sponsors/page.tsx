'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { SponsorProgram } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { ArrowUpRight, FolderKanban, Users } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function AdminSponsorsPage() {
  const { sponsorPrograms } = useApp();
  const [tab, setTab] = useState<'SPONSOR' | 'PROGRAM' | 'REALISASI'>('SPONSOR');
  const [selected, setSelected] = useState<SponsorProgram | null>(null);

  return (
    <AdminShell title="Sponsorship & CSR" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'SPONSOR', label: 'Sponsor' },
              { id: 'PROGRAM', label: 'Program' },
              { id: 'REALISASI', label: 'Realisasi' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'SPONSOR' | 'PROGRAM' | 'REALISASI')}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link
            href="/sponsor/dashboard"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            Buka Portal Sponsor
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5">
            <Users className="w-5 h-5 text-[#15803D]" />
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">12</p>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Sponsor Aktif</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5">
            <FolderKanban className="w-5 h-5 text-[#1769C2]" />
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">15</p>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Program CSR</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Total Dukungan</p>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              Rp 3.250.000.000
            </p>
            <strong className="text-xs text-[#15803D]">78%</strong>
          </div>
          <div className="h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
            <div className="h-full rounded-full bg-[#15803D] w-[78%]" />
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Program Terbaru</h2>
          {sponsorPrograms.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p)}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-3 text-left hover:border-[#15803D]"
            >
              <img
                src={p.imageUrl}
                alt={p.title}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{p.title}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{p.sponsorName}</p>
                <div className="flex items-center justify-between mt-1">
                  <strong className="text-xs text-[#102F60] dark:text-white tabular-nums">
                    {formatIdr(p.fundingAmountIdr)}
                  </strong>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                    {p.status === 'AKTIF' ? 'Aktif' : p.status}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Program CSR'}
        subtitle={selected?.sponsorName}
      >
        {selected && (
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Dana Terikat</span>
              <strong className="tabular-nums">{formatIdr(selected.fundingAmountIdr)}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Realisasi</span>
              <strong className="text-[#15803D] tabular-nums">{selected.realizationPct}%</strong>
            </div>
            <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
              {selected.restrictedFundsRule}
            </p>
          </div>
        )}
      </ModalCard>
    </AdminShell>
  );
}
