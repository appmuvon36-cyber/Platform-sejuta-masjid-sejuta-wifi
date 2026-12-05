'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { useApp } from '@/lib/store/AppContext';
import type { NotificationItem } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function FinanceNotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const [tab, setTab] = useState<'ALL' | 'KEUANGAN' | 'PROGRAM' | 'SISTEM'>('ALL');
  const [selected, setSelected] = useState<NotificationItem | null>(null);

  const scoped = notifications.filter((n) => n.scope === 'FINANCE');
  const filtered = scoped.filter((n) => {
    if (tab === 'KEUANGAN') return n.category === 'Keuangan';
    if (tab === 'PROGRAM') return n.category === 'Program';
    if (tab === 'SISTEM') return n.category === 'Sistem';
    return true;
  });

  return (
    <FinanceShell title="Notifikasi" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'KEUANGAN', label: 'Keuangan' },
              { id: 'PROGRAM', label: 'Program' },
              { id: 'SISTEM', label: 'Sistem' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'ALL' | 'KEUANGAN' | 'PROGRAM' | 'SISTEM')}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => markAllNotificationsRead('FINANCE')}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-[#15803D]" />
            Tandai Dibaca
          </button>
        </div>

        <div className="space-y-2.5">
          {filtered.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markNotificationRead(n.id);
                setSelected(n);
              }}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-left hover:border-[#15803D]"
            >
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{n.title}</p>
                  {!n.read && <span className="w-2 h-2 rounded-full bg-[#B91C1C]" />}
                </div>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{n.message}</p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-1">{n.timeLabel}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Notifikasi Keuangan'}
        subtitle={selected?.timeLabel}
        footer={
          selected?.href && (
            <Link
              href={selected.href}
              onClick={() => setSelected(null)}
              className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center"
            >
              {selected.ctaLabel || 'Tinjau'}
            </Link>
          )
        }
      >
        <p className="text-xs leading-relaxed">{selected?.detailBody || selected?.message}</p>
      </ModalCard>
    </FinanceShell>
  );
}
