'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import type { PlatformNationalProgram } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Plus } from 'lucide-react';
import React, { useState } from 'react';

export default function AdminProgramsPage() {
  const { nationalPrograms, createNationalProgram, showToast } = useApp();
  const [tab, setTab] = useState<'ALL' | 'Aktif' | 'Draft' | 'Selesai'>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<PlatformNationalProgram | null>(null);

  const [title, setTitle] = useState('');
  const [targetMosques, setTargetMosques] = useState('500');
  const [periodLabel, setPeriodLabel] = useState('2026 - 2027');
  const [status, setStatus] = useState<PlatformNationalProgram['status']>('Aktif');

  const filtered = nationalPrograms.filter((p) => (tab === 'ALL' ? true : p.status === tab));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Judul program nasional wajib diisi.');
      return;
    }
    createNationalProgram({
      title: title.trim(),
      targetMosques: Number(targetMosques) || 100,
      reachedMosques: 0,
      progressPct: 0,
      status,
      imageUrl: '/images/mosque_banner_program.jpg',
      periodLabel: periodLabel.trim() || '2026 - 2027',
    });
    setTitle('');
    setCreateOpen(false);
  };

  return (
    <AdminShell title="Program" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {(['ALL', 'Aktif', 'Draft', 'Selesai'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-2 rounded-lg text-xs font-bold ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t === 'ALL' ? 'Semua' : t}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p)}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-3.5 text-left hover:border-[#15803D]"
            >
              <img
                src={p.imageUrl}
                alt={p.title}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{p.title}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                  {p.reachedMosques.toLocaleString('id-ID')} Masjid • <strong>{p.progressPct}%</strong>
                </p>
                <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                  <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${p.progressPct}%` }} />
                </div>
              </div>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Buat Program
        </button>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Detail Program'}
        subtitle={selected?.periodLabel}
      >
        {selected && (
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Target Nasional</span>
              <strong className="tabular-nums">{selected.targetMosques.toLocaleString('id-ID')} Masjid</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Tercapai</span>
              <strong className="text-[#15803D] tabular-nums">
                {selected.reachedMosques.toLocaleString('id-ID')} Masjid ({selected.progressPct}%)
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Status</span>
              <strong>{selected.status}</strong>
            </div>
          </div>
        )}
      </ModalCard>

      <ModalCard
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Program Nasional Baru"
        subtitle="Tambahkan inisiatif program di Control Plane"
      >
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nama Program *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Program WiFi Masjid Gelombang 4"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Target Masjid</label>
              <input
                type="number"
                value={targetMosques}
                onChange={(e) => setTargetMosques(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Status Awal</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PlatformNationalProgram['status'])}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Aktif">Aktif</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">Periode</label>
            <input
              type="text"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Program Nasional
          </button>
        </form>
      </ModalCard>
    </AdminShell>
  );
}
