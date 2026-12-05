'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { useApp } from '@/lib/store/AppContext';
import type { FinancePartnerContract } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Building2, ChevronRight, Handshake, Plus, Router } from 'lucide-react';
import React, { useState } from 'react';

export default function FinancePartnersPage() {
  const { financeContracts, addFinanceContract, showToast } = useApp();
  const [tab, setTab] = useState<'ISP' | 'Vendor' | 'Sponsor'>('ISP');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<FinancePartnerContract | null>(null);

  const [name, setName] = useState('');
  const [partnerType, setPartnerType] = useState<'ISP' | 'Vendor' | 'Sponsor'>('ISP');
  const [contractStatus, setContractStatus] = useState('Kontrak Aktif');
  const [validUntil, setValidUntil] = useState('31 Des 2027');
  const [contractValueLabel, setContractValueLabel] = useState('SLA 99% • Termin Aktivasi');

  const counts = {
    ISP: financeContracts.filter((c) => c.partnerType === 'ISP').length,
    Vendor: financeContracts.filter((c) => c.partnerType === 'Vendor').length,
    Sponsor: financeContracts.filter((c) => c.partnerType === 'Sponsor').length,
  };

  const filtered = financeContracts.filter((c) => c.partnerType === tab);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama mitra wajib diisi.');
      return;
    }
    addFinanceContract({
      name: name.trim(),
      partnerType,
      contractStatus: contractStatus.trim() || 'Aktif',
      validUntil: validUntil.trim() || '31 Des 2027',
      contractValueLabel: contractValueLabel.trim() || 'Perjanjian Standar',
    });
    setName('');
    setCreateOpen(false);
  };

  return (
    <FinanceShell title="Mitra & Kontrak" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1 w-full sm:w-auto">
          {(['ISP', 'Vendor', 'Sponsor'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t} ({counts[t]})
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filtered.map((c) => {
            const Icon = c.partnerType === 'ISP' ? Router : c.partnerType === 'Vendor' ? Building2 : Handshake;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c)}
                className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 text-left hover:border-[#15803D]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{c.name}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                      {c.partnerType} • {c.contractStatus}
                    </p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                      Berlaku s/d {c.validUntil}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Mitra
        </button>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Detail Kontrak'}
        subtitle={selected?.partnerType}
      >
        {selected && (
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Status Kontrak</span>
              <strong className="text-[#15803D]">{selected.contractStatus}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Masa Berlaku</span>
              <strong>s/d {selected.validUntil}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span className="text-[#5B6474] dark:text-slate-400">Ketentuan</span>
              <strong>{selected.contractValueLabel}</strong>
            </div>
          </div>
        )}
      </ModalCard>

      <ModalCard
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Mitra & Kontrak"
        subtitle="Registrasi kontrak keuangan baru"
      >
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nama Mitra / Perusahaan</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: PT Fiber Amanah"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Tipe Mitra</label>
              <select
                value={partnerType}
                onChange={(e) => setPartnerType(e.target.value as 'ISP' | 'Vendor' | 'Sponsor')}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="ISP">ISP</option>
                <option value="Vendor">Vendor</option>
                <option value="Sponsor">Sponsor</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Berlaku Sampai</label>
              <input
                type="text"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">Status &amp; Ringkasan Nilai</label>
            <input
              type="text"
              value={contractValueLabel}
              onChange={(e) => setContractValueLabel(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Mitra &amp; Kontrak
          </button>
        </form>
      </ModalCard>
    </FinanceShell>
  );
}
