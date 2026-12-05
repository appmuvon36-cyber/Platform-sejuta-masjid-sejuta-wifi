'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { CheckCircle2, History } from 'lucide-react';
import React, { useState } from 'react';

export default function SupportServiceStatusPage() {
  const { systemServices } = useApp();
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <SupportShell title="Status Layanan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#15803D] text-white flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">
            Seluruh Layanan Berjalan Normal
          </h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Terakhir diperbarui: 2 Des 2026, 10:00 WIB
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {systemServices.map((svc) => (
            <div key={svc.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#15803D] shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white truncate">
                  {svc.serviceName}
                </span>
              </div>
              <span className="text-xs font-extrabold text-[#15803D] dark:text-emerald-400 shrink-0">
                {svc.status}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="w-full min-h-[46px] rounded-xl border border-[#1769C2] text-[#1769C2] dark:text-[#56B8E8] font-bold text-xs inline-flex items-center justify-center gap-2 hover:bg-[#EBF5FB] dark:hover:bg-[#0F1F3A]"
        >
          <History className="w-4 h-4" />
          Riwayat Status Layanan
        </button>
      </div>

      <ModalCard
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Riwayat Status Layanan"
        subtitle="Catatan ketersediaan 30 hari terakhir"
      >
        <div className="space-y-2.5 text-xs">
          {systemServices.map((s) => (
            <div key={s.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
              <div className="flex justify-between font-bold">
                <span>{s.serviceName}</span>
                <span className="text-[#15803D] tabular-nums">Uptime {s.uptimeLabel}</span>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">{s.note}</p>
            </div>
          ))}
        </div>
      </ModalCard>
    </SupportShell>
  );
}
