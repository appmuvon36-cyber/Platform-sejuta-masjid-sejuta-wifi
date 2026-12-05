'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import type { NotificationItem } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Bell, Headphones, Settings, Ticket, Wifi } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function AdminSupportPage() {
  const { notifications, markNotificationRead } = useApp();
  const [selected, setSelected] = useState<NotificationItem | null>(null);

  const scoped = notifications.filter((n) => n.scope === 'ADMIN');

  return (
    <AdminShell title="Notifikasi & Support" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/support/notifications"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center text-center gap-2 hover:border-[#15803D]"
          >
            <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold text-[#102F60] dark:text-white">
              Notifikasi Real-time
            </span>
          </Link>

          <Link
            href="/support/tickets"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center text-center gap-2 hover:border-[#1769C2]"
          >
            <div className="w-11 h-11 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center">
              <Headphones className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold text-[#102F60] dark:text-white">
              Pusat Bantuan (Tiket)
            </span>
          </Link>
        </div>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Notifikasi Terbaru
            </h2>
            <Link
              href="/support/dashboard"
              className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              Portal Support →
            </Link>
          </div>

          <div className="space-y-2.5">
            {scoped.map((n) => {
              const Icon = n.category === 'Tiket' ? Ticket : n.category === 'Operasional' ? Settings : Wifi;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    setSelected(n);
                  }}
                  className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 text-left hover:border-[#15803D]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{n.title}</p>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{n.message}</p>
                    </div>
                  </div>
                  {!n.read && <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] shrink-0" />}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Detail Alert'}
        subtitle={selected?.timeLabel}
        footer={
          selected?.href && (
            <Link
              href={selected.href}
              onClick={() => setSelected(null)}
              className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center"
            >
              {selected.ctaLabel || 'Tindak Lanjuti'}
            </Link>
          )
        }
      >
        <p className="text-xs leading-relaxed">{selected?.detailBody || selected?.message}</p>
      </ModalCard>
    </AdminShell>
  );
}
