'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';

export default function NotifikasiPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const publicItems = notifications.filter((n) => n.scope === 'PUBLIC');
  const groups = ['Hari ini', 'Kemarin', 'Sebelumnya'] as const;

  return (
    <PublicShell title="Notifikasi" showBack>
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Notifikasi</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Pembaruan kampanye masjid, status pendaftaran minat, dan panduan terbaru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => markAllNotificationsRead('PUBLIC')}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#1769C2] inline-flex items-center gap-1.5 shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            Tandai Dibaca
          </button>
        </div>

        {groups.map((grp) => {
          const list = publicItems.filter((n) => n.group === grp);
          if (list.length === 0) return null;
          return (
            <section key={grp} className="space-y-2">
              <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
                {grp}
              </h2>
              <div className="space-y-2">
                {list.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href || '/'}
                    onClick={() => markNotificationRead(n.id)}
                    className={`block rounded-2xl border p-4 transition ${
                      n.read
                        ? 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F]'
                        : 'bg-[#EBF5FB] dark:bg-[#142646] border-[#1769C2]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0F1F3A] text-[#15803D] flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#102F60] dark:text-white">{n.title}</p>
                          <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5 leading-relaxed">
                            {n.message}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#5B6474] shrink-0">
                        {n.timeLabel}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </PublicShell>
  );
}
