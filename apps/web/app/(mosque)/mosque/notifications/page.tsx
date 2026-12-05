'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function MosqueNotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const [filter, setFilter] = useState<'Semua' | 'Kampanye' | 'Sistem'>('Semua');

  const mosqueItems = notifications.filter(
    (n) => n.scope === 'MOSQUE' && (filter === 'Semua' || n.category === filter)
  );

  return (
    <MosqueShell title="Notifikasi" showBack>
      <div className="max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1">
            {(['Semua', 'Kampanye', 'Sistem'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilter(t)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                  filter === t ? 'bg-[#102F60] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => markAllNotificationsRead('MOSQUE')}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#15803D] inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" />
            Tandai Semua Dibaca
          </button>
        </div>

        <div className="space-y-2.5">
          {mosqueItems.map((n) => (
            <Link
              key={n.id}
              href={n.href || '/mosque/dashboard'}
              onClick={() => markNotificationRead(n.id)}
              className={`block rounded-2xl border p-4 transition ${
                n.read
                  ? 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F]'
                  : 'bg-emerald-50/70 dark:bg-[#142646] border-[#15803D]/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0F1F3A] text-[#15803D] flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white">{n.title}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{n.message}</p>
                  <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-400 mt-1">
                    {n.timeLabel}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </MosqueShell>
  );
}
