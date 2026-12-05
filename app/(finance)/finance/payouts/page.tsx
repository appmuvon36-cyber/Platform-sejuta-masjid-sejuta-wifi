'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import type { FinancePayout } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Building2, CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';

export default function FinancePayoutsPage() {
  const { financePayouts, financeSession, createFinancePayout, approveFinancePayout, showToast } =
    useApp();
  const [tab, setTab] = useState<'Menunggu' | 'Diproses' | 'Selesai'>('Menunggu');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<FinancePayout | null>(null);

  const [partnerName, setPartnerName] = useState('PT Nusantara Internet');
  const [partnerType, setPartnerType] = useState<'ISP' | 'Vendor'>('ISP');
  const [description, setDescription] = useState('Instalasi 4 Masjid Prioritas');
  const [mosqueCount, setMosqueCount] = useState('4');
  const [amountIdr, setAmountIdr] = useState('240000000');
  const [evidenceChecked, setEvidenceChecked] = useState(true);
  const [approverName, setApproverName] = useState('Manajer Keuangan B');

  const counts = {
    Menunggu: financePayouts.filter((p) => p.status === 'Menunggu').length,
    Diproses: financePayouts.filter((p) => p.status === 'Diproses').length,
    Selesai: financePayouts.filter((p) => p.status === 'Selesai').length,
  };

  const filtered = financePayouts.filter((p) => p.status === tab);

  const badgeStyle = (st: FinancePayout['status']) => {
    if (st === 'Selesai')
      return 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300';
    if (st === 'Diproses')
      return 'bg-sky-50 text-[#1769C2] dark:bg-sky-950/60 dark:text-sky-300';
    return 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300';
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim() || !amountIdr.trim()) {
      showToast('Lengkapi nama mitra dan nominal payout.');
      return;
    }
    createFinancePayout({
      partnerName: partnerName.trim(),
      partnerType,
      description: description.trim() || 'Pencairan Termin Mitra',
      mosqueCount: Number(mosqueCount) || 1,
      amountIdr: Number(amountIdr) || 0,
      activationEvidenceVerified: evidenceChecked,
    });
    setCreateOpen(false);
  };

  const handleApprove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!selected.activationEvidenceVerified) {
      showToast('Payout tidak dapat disetujui sebelum bukti aktivasi terverifikasi.');
      return;
    }
    if (approverName.trim().toLowerCase() === selected.requestedBy.trim().toLowerCase()) {
      showToast('Dual-control: Checker harus berbeda dari pembuat pengajuan.');
      return;
    }
    approveFinancePayout(selected.id, approverName.trim() || 'Manajer Keuangan B');
    setSelected(null);
  };

  return (
    <FinanceShell title="Payout Mitra" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1 w-full sm:w-auto">
          {(['Menunggu', 'Diproses', 'Selesai'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 sm:flex-initial px-3 py-2 rounded-lg text-xs font-bold transition ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t === 'Menunggu'
                ? `Menunggu (${counts.Menunggu})`
                : t === 'Diproses'
                ? `Diproses (${counts.Diproses})`
                : `Selesai (${counts.Selesai})`}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setApproverName(
                  p.requestedBy === financeSession.officerName ? 'Manajer Keuangan B' : financeSession.officerName
                );
                setSelected(p);
              }}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 text-left hover:border-[#15803D] transition"
            >
              <div className="w-11 h-11 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] dark:text-[#56B8E8] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                  {p.partnerName}
                </p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{p.description}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span className="text-xs font-extrabold text-[#102F60] dark:text-white tabular-nums">
                    {formatIdr(p.amountIdr)}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${badgeStyle(p.status)}`}>
                    {p.status}
                  </span>
                </div>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center text-xs text-[#5B6474] dark:text-slate-300">
              Tidak ada pengajuan payout pada status {tab}.
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Buat Payout
        </button>
      </div>

      <ModalCard
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Pengajuan Payout Mitra"
        subtitle="Persetujuan dual-control diperlukan sebelum pencairan"
      >
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nama Mitra</label>
            <input
              type="text"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Tipe Mitra</label>
              <select
                value={partnerType}
                onChange={(e) => setPartnerType(e.target.value as 'ISP' | 'Vendor')}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="ISP">ISP</option>
                <option value="Vendor">Vendor</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Jumlah Masjid</label>
              <input
                type="number"
                min={1}
                value={mosqueCount}
                onChange={(e) => setMosqueCount(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">Deskripsi Termin</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Nominal Payout (Rp)</label>
            <input
              type="number"
              min={100000}
              value={amountIdr}
              onChange={(e) => setAmountIdr(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
            <input
              type="checkbox"
              checked={evidenceChecked}
              onChange={(e) => setEvidenceChecked(e.target.checked)}
              className="mt-0.5 accent-[#15803D]"
            />
            <span>Bukti aktivasi WiFi masjid &amp; BAST instalasi telah terverifikasi</span>
          </label>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Ajukan Payout
          </button>
        </form>
      </ModalCard>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="Verifikasi & Persetujuan Payout"
        subtitle={selected?.partnerName}
      >
        {selected && (
          <form onSubmit={handleApprove} className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#5B6474] dark:text-slate-400">Nominal Pencairan</span>
                <strong className="text-[#102F60] dark:text-white tabular-nums">
                  {formatIdr(selected.amountIdr)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B6474] dark:text-slate-400">Cakupan</span>
                <strong>{selected.mosqueCount} Masjid ({selected.partnerType})</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B6474] dark:text-slate-400">Maker (Pengaju)</span>
                <strong>{selected.requestedBy}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B6474] dark:text-slate-400">Bukti Aktivasi</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {selected.activationEvidenceVerified ? 'Terverifikasi' : 'Belum Lengkap'}
                </span>
              </div>
            </div>

            {selected.status !== 'Selesai' ? (
              <>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed">
                    Segregation of duties: Persetujuan harus dilakukan oleh Checker yang berbeda dari Maker ({selected.requestedBy}).
                  </p>
                </div>
                <div>
                  <label className="block font-bold mb-1">Nama Approver (Checker)</label>
                  <input
                    type="text"
                    value={approverName}
                    onChange={(e) => setApproverName(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm"
                >
                  {selected.status === 'Menunggu'
                    ? 'Setujui & Proses Payout'
                    : 'Tandai Payout Selesai'}
                </button>
              </>
            ) : (
              <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 text-[#15803D] dark:text-emerald-300 font-bold text-center">
                Payout telah disetujui oleh {selected.approvedBy || 'Manajer Keuangan B'} dan selesai.
              </div>
            )}
          </form>
        )}
      </ModalCard>
    </FinanceShell>
  );
}
