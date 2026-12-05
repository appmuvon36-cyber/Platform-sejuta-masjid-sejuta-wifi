'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { MosqueGoogleMap } from '@/components/maps/MosqueGoogleMap';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { ClipboardCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import React, { useState } from 'react';

export default function AdminAllocationsPage() {
  const { mosques, campaigns, ispPartners, ispJobs, assignIspToCampaign, showToast } = useApp();
  const [tab, setTab] = useState<'PENUGASAN' | 'MONITORING'>('PENUGASAN');
  const [selectedMosqueId, setSelectedMosqueId] = useState(mosques[0]?.id || 'mosque-al-ikhlas');
  const [modalMode, setModalMode] = useState<'AUTO' | 'MANUAL' | 'EVALUASI' | null>(null);

  const [campaignId, setCampaignId] = useState(campaigns[0]?.id || '');
  const [ispId, setIspId] = useState(ispPartners[0]?.id || '');
  const [dueDate, setDueDate] = useState('2026-12-20');
  const [reason, setReason] = useState('Pemenuhan target 25 minat tervalidasi & kesiapan FTTH.');

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignId || !ispId || !reason.trim()) {
      showToast('Pilih kampanye, ISP, dan alasan penetapan.');
      return;
    }
    assignIspToCampaign({
      campaignId,
      ispId,
      purpose: 'Validasi Coverage & Instalasi WiFi Masjid',
      dueDate,
      allowedFieldsScope: 'Nama tersamar, Kelurahan/Kecamatan & Preferensi Paket',
      reason: reason.trim(),
    });
    setModalMode(null);
  };

  return (
    <AdminShell title="Orkestrasi ISP" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          <button
            type="button"
            onClick={() => setTab('PENUGASAN')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              tab === tab && tab === 'PENUGASAN'
                ? 'bg-[#15803D] text-white'
                : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Penugasan
          </button>
          <button
            type="button"
            onClick={() => setTab('MONITORING')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              tab === 'MONITORING' ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Monitoring
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F]">
          <MosqueGoogleMap
            mosques={mosques}
            campaigns={campaigns}
            selectedMosqueId={selectedMosqueId}
            onSelectMosque={setSelectedMosqueId}
            heightClass="h-56"
          />
          <div className="p-4 space-y-1 text-xs border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
            <p className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Wilayah: Kota Bogor
            </p>
            <p className="text-[#5B6474] dark:text-slate-300">Kampanye: 8 • Target Instalasi: 8 Masjid</p>
            <p className="text-[#5B6474] dark:text-slate-300">
              ISP: <strong className="text-[#102F60] dark:text-white">PT Nusantara Internet</strong> • Status:{' '}
              <strong className="text-[#15803D]">Berjalan</strong>
            </p>
          </div>
        </div>

        {tab === 'MONITORING' && (
          <div className="space-y-2">
            {ispJobs.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-extrabold text-[#102F60] dark:text-white truncate">{job.mosqueName}</p>
                  <p className="text-[#5B6474] dark:text-slate-300">
                    {job.city} • {job.stage}
                  </p>
                </div>
                <strong className="text-[#15803D] tabular-nums">{job.progressPct}%</strong>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setModalMode('AUTO')}
            className="min-h-[64px] rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-2.5 flex flex-col items-center justify-center gap-1 hover:border-[#15803D]"
          >
            <Sparkles className="w-5 h-5 text-[#15803D]" />
            <span className="text-[11px] font-bold">Auto-Assign</span>
          </button>
          <button
            type="button"
            onClick={() => setModalMode('MANUAL')}
            className="min-h-[64px] rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-2.5 flex flex-col items-center justify-center gap-1 hover:border-[#1769C2]"
          >
            <SlidersHorizontal className="w-5 h-5 text-[#1769C2]" />
            <span className="text-[11px] font-bold">Manual</span>
          </button>
          <button
            type="button"
            onClick={() => setModalMode('EVALUASI')}
            className="min-h-[64px] rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-2.5 flex flex-col items-center justify-center gap-1 hover:border-[#B45309]"
          >
            <ClipboardCheck className="w-5 h-5 text-[#B45309]" />
            <span className="text-[11px] font-bold">Evaluasi</span>
          </button>
        </div>
      </div>

      <ModalCard
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={
          modalMode === 'AUTO'
            ? 'Auto-Assign Mitra ISP'
            : modalMode === 'MANUAL'
            ? 'Penetapan ISP Manual'
            : 'Evaluasi Kinerja & SLA ISP'
        }
        subtitle="Orkestrasi penugasan berdasarkan cakupan & SLA"
      >
        {(modalMode === 'AUTO' || modalMode === 'MANUAL') && (
          <form onSubmit={handleAssign} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1">Kampanye Masjid</label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                {campaigns.map((c) => {
                  const m = mosques.find((ms) => ms.id === c.mosqueId);
                  return (
                    <option key={c.id} value={c.id}>
                      {m?.name || c.title} ({c.validInterestsCount}/{c.targetValidInterests})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Mitra ISP Terverifikasi</label>
              <select
                value={ispId}
                onChange={(e) => setIspId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                {ispPartners.map((isp) => (
                  <option key={isp.id} value={isp.id}>
                    {isp.companyName} (SLA {isp.slaPercent}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Batas Waktu Validasi</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Alasan Penugasan *</label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
            >
              Tetapkan ISP Sekarang
            </button>
          </form>
        )}

        {modalMode === 'EVALUASI' && (
          <div className="space-y-2.5 text-xs">
            {ispPartners.map((isp) => (
              <div key={isp.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
                <div>
                  <p className="font-bold">{isp.companyName}</p>
                  <p className="text-[#5B6474] dark:text-slate-400">
                    {isp.coverageRegions.join(', ')}
                  </p>
                </div>
                <strong className="text-[#15803D] tabular-nums">SLA {isp.slaPercent}%</strong>
              </div>
            ))}
          </div>
        )}
      </ModalCard>
    </AdminShell>
  );
}
