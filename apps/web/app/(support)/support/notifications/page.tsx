'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import { Bell, CheckCheck, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function SupportNotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const [tab, setTab] = useState<'ALL' | 'PENTING' | 'SISTEM'>('ALL');

  const scoped = notifications.filter((n) => n.scope === 'SUPPORT');
  const filtered = scoped.filter((n) => {
    if (tab === 'PENTING') return n.category === 'Kampanye' || n.category === 'Penugasan';
    if (tab === 'SISTEM') return n.category === 'Sistem' || n.category === 'Program';
    return true;
  });

  return (
    <SupportShell title="Notifikasi" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'ALL', label: `Semua (${scoped.length})` },
              { id: 'PENTING', label: 'Penting' },
              { id: 'SISTEM', label: 'Sistem' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'ALL' | 'PENTING' | 'SISTEM')}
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
            onClick={() => markAllNotificationsRead('SUPPORT')}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-[#15803D]" />
            Tandai Dibaca
          </button>
        </div>

        <div className="space-y-2.5">
          {filtered.map((n) => (
            <Link
              key={n.id}
              href={`/support/notifications/${n.id}`}
              onClick={() => markNotificationRead(n.id)}
              className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 hover:border-[#15803D] transition"
            >
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{n.title}</p>
                  {!n.read && <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] shrink-0" />}
                </div>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{n.message}</p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-1">{n.timeLabel}</p>
              </div>
            </Link>
          ))}
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 flex items-start gap-2.5 text-[11px] text-[#172033] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Demi privasi &amp; keamanan akun, notifikasi tidak memuat alamat lengkap warga, nomor WhatsApp sensitif, maupun kode autentikasi rahasia.
          </p>
        </div>
      </div>
    </SupportShell>
  );
}
