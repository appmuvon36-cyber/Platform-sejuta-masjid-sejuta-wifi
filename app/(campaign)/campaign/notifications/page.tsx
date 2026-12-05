'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import type { NotificationItem } from '@/packages/schemas';
import { ArrowRight, Bell, CheckCheck, Megaphone, Router, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

type TabKey = 'SEMUA' | 'KAMPANYE' | 'SISTEM';

export default function CampaignNotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const [tab, setTab] = useState<TabKey>('SEMUA');
  const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);

  const scoped = useMemo(() => {
    return notifications.filter((n) => {
      if (n.scope !== 'CAMPAIGN') return false;
      if (tab === 'KAMPANYE') return n.category === 'Kampanye';
      if (tab === 'SISTEM') return n.category === 'Sistem' || n.category === 'Layanan';
      return true;
    });
  }, [notifications, tab]);

  const unreadCount = scoped.filter((n) => !n.read).length;

  return (
    <CampaignShell title="Notifikasi" showBack backHref="/campaign/dashboard">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                { key: 'SEMUA', label: 'Semua' },
                { key: 'KAMPANYE', label: 'Kampanye' },
                { key: 'SISTEM', label: 'Sistem' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                  tab === item.key
                    ? 'bg-[#102F60] text-white'
                    : 'bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead('CAMPAIGN')}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold text-[#15803D] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 inline-flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4" />
              Tandai Semua Dibaca
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {scoped.map((item) => {
            const Icon =
              item.category === 'Kampanye' ? Megaphone : item.category === 'Sistem' ? Router : Settings;
            return (
              <div
                key={item.id}
                onClick={() => {
                  markNotificationRead(item.id);
                  setSelectedNotif(item);
                }}
                className={`rounded-2xl border p-4 flex items-start gap-3 transition cursor-pointer ${
                  item.read
                    ? 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F]'
                    : 'bg-[#ECFDF5]/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#102F60] dark:text-white">{item.title}</p>
                    {!item.read && <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] shrink-0" />}
                  </div>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">{item.message}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.timeLabel}</span>
                    {item.href && (
                      <Link
                        href={item.href}
                        className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
                      >
                        Buka →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {scoped.length === 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center space-y-2">
              <Bell className="w-8 h-8 text-[#5B6474] mx-auto" />
              <p className="text-sm font-bold text-[#102F60] dark:text-white">Tidak ada notifikasi di kategori ini.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal Detail Notifikasi */}
      {selectedNotif && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
                  {selectedNotif.category} • {selectedNotif.timeLabel}
                </span>
                <h2 className="font-bold text-base text-[#102F60] dark:text-white mt-0.5">
                  {selectedNotif.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#172033] dark:text-slate-200 leading-relaxed">
              {selectedNotif.message}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold"
              >
                Tutup
              </button>
              {selectedNotif.href && (
                <Link
                  href={selectedNotif.href}
                  onClick={() => setSelectedNotif(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  Tindak Lanjuti
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </CampaignShell>
  );
}
