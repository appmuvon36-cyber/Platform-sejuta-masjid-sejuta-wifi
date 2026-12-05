'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { useApp } from '@/lib/store/AppContext';
import type { FinanceAuditEntry } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileSearch,
  History,
  ShieldCheck,
  Stamp,
} from 'lucide-react';
import React, { useState } from 'react';

export default function FinanceAuditPage() {
  const { financeAudits } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<FinanceAuditEntry['category'] | null>(null);

  const categories: Array<{
    cat: FinanceAuditEntry['category'];
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { cat: 'Log Aktivitas', sub: 'Riwayat perubahan & tindakan', icon: History },
    { cat: 'Jejak Persetujuan', sub: 'Approval, verifikasi, dan kontrol', icon: Stamp },
    { cat: 'Dokumen Kepatuhan', sub: 'Kebijakan, SOP, dan peraturan', icon: ShieldCheck },
    { cat: 'Audit Internal', sub: 'Pemeriksaan dan temuan', icon: ClipboardCheck },
    { cat: 'Audit Eksternal', sub: 'Laporan auditor independen', icon: FileSearch },
  ];

  const categoryEntries = selectedCategory
    ? financeAudits.filter((a) => a.category === selectedCategory)
    : [];

  return (
    <FinanceShell title="Audit & Kepatuhan" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="space-y-2.5">
          {categories.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.cat}
                type="button"
                onClick={() => setSelectedCategory(item.cat)}
                className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 text-left hover:border-[#15803D]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{item.cat}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{item.sub}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Status Kepatuhan</p>
            <p className="text-sm font-extrabold text-[#15803D] dark:text-emerald-300">Sesuai Ketentuan</p>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
              Terakhir diperbarui: 10 Okt 2026
            </p>
          </div>
        </div>
      </div>

      <ModalCard
        open={selectedCategory !== null}
        onClose={() => setSelectedCategory(null)}
        title={selectedCategory || 'Audit'}
        subtitle="Jejak audit append-only Finance Management"
      >
        <div className="space-y-2.5 text-xs">
          {categoryEntries.map((entry) => (
            <div key={entry.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[#102F60] dark:text-white">{entry.title}</strong>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                  {entry.status}
                </span>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">{entry.detail}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {entry.actor} • {entry.timestamp}
              </p>
            </div>
          ))}
        </div>
      </ModalCard>
    </FinanceShell>
  );
}
