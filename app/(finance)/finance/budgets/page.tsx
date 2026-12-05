'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { FinanceBudget } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function FinanceBudgetsPage() {
  const { financeBudgets, createFinanceBudget, showToast } = useApp();
  const [tab, setTab] = useState<'Aktif' | 'Rencana' | 'Selesai'>('Aktif');
  const [openCreate, setOpenCreate] = useState(false);
  const [programTitle, setProgramTitle] = useState('');
  const [period, setPeriod] = useState('1 Jan 2027 – 30 Jun 2027');
  const [allocatedIdr, setAllocatedIdr] = useState(250000000);
  const [status, setStatus] = useState<FinanceBudget['status']>('Rencana');

  const filtered = financeBudgets.filter((b) => b.status === tab);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!programTitle.trim() || allocatedIdr <= 0) {
      showToast('Judul program dan nominal pagu anggaran wajib diisi.');
      return;
    }
    createFinanceBudget({
      programTitle: programTitle.trim(),
      period: period.trim() || '2027',
      allocatedIdr,
      status,
    });
    setTab(status);
    setProgramTitle('');
    setOpenCreate(false);
  };

  return (
    <FinanceShell title="Anggaran Program" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {(['Aktif', 'Rencana', 'Selesai'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center text-xs text-[#5B6474] dark:text-slate-300">
            Belum ada anggaran pada kategori status {tab}.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((b) => (
              <Link
                key={b.id}
                href={`/finance/budgets/${b.id}`}
                className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#15803D] transition shadow-xs space-y-3"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={b.imageUrl}
                    alt={b.programTitle}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                      {b.programTitle}
                    </p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      Anggaran <strong>{formatIdr(b.allocatedIdr)}</strong>
                    </p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      Realisasi <strong className="text-[#15803D]">{formatIdr(b.realizedIdr)}</strong>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#15803D]"
                      style={{ width: `${b.realizationPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-[#102F60] dark:text-white tabular-nums">
                    {b.realizationPct}%
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpenCreate(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Anggaran Program
        </button>
      </div>

      <ModalCard
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Tambah Anggaran Program Baru"
        subtitle="Penetapan pagu anggaran & pos realisasi program"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nama Program *</label>
            <input
              type="text"
              value={programTitle}
              onChange={(e) => setProgramTitle(e.target.value)}
              placeholder="Contoh: Subsidi WiFi Masjid Jawa Tengah"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Periode</label>
              <input
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as FinanceBudget['status'])}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Rencana">Rencana</option>
                <option value="Aktif">Aktif</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">Pagu Anggaran (Rp) *</label>
            <input
              type="number"
              min={10000000}
              step={5000000}
              value={allocatedIdr}
              onChange={(e) => setAllocatedIdr(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] tabular-nums"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Rencana Anggaran
          </button>
        </form>
      </ModalCard>
    </FinanceShell>
  );
}
