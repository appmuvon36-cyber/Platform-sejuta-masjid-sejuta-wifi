'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import type { PortalTicketStatus } from '@/packages/schemas';
import { Plus, Ticket } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function SupportTicketsPage() {
  const { supportTickets } = useApp();
  const [tab, setTab] = useState<'ALL' | 'AKTIF' | 'SELESAI'>('ALL');

  const activeCount = supportTickets.filter((t) => t.status !== 'Selesai').length;
  const doneCount = supportTickets.filter((t) => t.status === 'Selesai').length;

  const filtered = supportTickets.filter((t) => {
    if (tab === 'AKTIF') return t.status !== 'Selesai';
    if (tab === 'SELESAI') return t.status === 'Selesai';
    return true;
  });

  const badgeStyle = (st: PortalTicketStatus) => {
    if (st === 'Selesai')
      return 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300';
    if (st === 'Dalam Proses')
      return 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300';
    return 'bg-red-50 text-[#B91C1C] dark:bg-red-950/60 dark:text-red-300';
  };

  return (
    <SupportShell title="Tiket Bantuan Saya" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'ALL', label: `Semua (${supportTickets.length})` },
              { id: 'AKTIF', label: `Aktif (${activeCount})` },
              { id: 'SELESAI', label: `Selesai (${doneCount})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'ALL' | 'AKTIF' | 'SELESAI')}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link
            href="/support/tickets/new"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Buat Tiket
          </Link>
        </div>

        <div className="space-y-2.5">
          {filtered.map((t) => (
            <Link
              key={t.id}
              href={`/support/tickets/${t.id}`}
              className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#15803D] transition"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#102F60] dark:text-white font-mono">
                      {t.ticketCode}
                    </span>
                    <span className="text-[11px] text-[#5B6474] dark:text-slate-400">{t.createdAt}</span>
                  </div>
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{t.title}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300">{t.category}</p>
                  <span className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${badgeStyle(t.status)}`}>
                    {t.status}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </SupportShell>
  );
}
