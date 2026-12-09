'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useResource } from '@/lib/api/useResource';
import { useNotifications } from '@/lib/notifications/NotificationsContext';
import { useApp } from '@/lib/store/AppContext';
import { listHelpArticles, listMyTickets } from '@sejuta/api-client';
import {
  Activity,
  Bell,
  BookOpen,
  CheckCircle2,
  Megaphone,
  MessageSquarePlus,
  PlusCircle,
  Ticket,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

export default function SupportDashboardPage() {
  const { supportSession } = useApp();
  const { unread } = useNotifications();
  const tickets = useResource((signal) => listMyTickets(signal), []);
  const announcements = useResource((signal) => listHelpArticles({ kind: 'announcement' }, signal), []);
  const count = (n: number | undefined) => (n === undefined ? '-' : n);
  const closed = (status: string) => status === 'resolved' || status === 'closed';
  const activeTickets = tickets.data?.filter((t) => !closed(t.status)).length;
  const doneTickets = tickets.data?.filter((t) => closed(t.status)).length;
  const latest = announcements.data?.[0];

  return (
    <SupportShell>
      <div className="space-y-5">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
            Halo, {supportSession.userName}
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">
            {supportSession.unitLabel}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            href="/support/notifications"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 hover:border-[#15803D]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {unread}
            </p>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Notifikasi Baru</p>
          </Link>

          <Link
            href="/support/tickets"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 hover:border-[#1769C2]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center">
              <Ticket className="w-5 h-5" />
            </div>
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {count(activeTickets)}
            </p>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Tiket Aktif</p>
          </Link>

          <Link
            href="/support/tickets"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 hover:border-[#15803D]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {count(doneTickets)}
            </p>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Tiket Selesai</p>
          </Link>

          <Link
            href="/support/announcements"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 hover:border-[#B45309]"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-[#B45309] flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </div>
            <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
              {count(announcements.data?.length)}
            </p>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Pengumuman</p>
          </Link>
        </div>

        <section className="space-y-2.5">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Akses Cepat</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { href: '/support/tickets/new', label: 'Buat Tiket', icon: PlusCircle },
              { href: '/support/help', label: 'Pusat Bantuan', icon: Bell },
              { href: '/support/faq', label: 'FAQ', icon: BookOpen },
              { href: '/support/status', label: 'Status Layanan', icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#15803D]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-[#102F60] dark:text-white">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <div className="grid sm:grid-cols-2 gap-3">
          <Link
            href="/support/announcements"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#1769C2]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#102F60] dark:text-white">Pengumuman Program</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                {latest ? latest.title : 'Belum ada pengumuman terbit'}
              </p>
            </div>
          </Link>

          <Link
            href="/support/feedback"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#15803D]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#102F60] dark:text-white">Saran &amp; Masukan</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Kirim evaluasi dan rating layanan platform
              </p>
            </div>
          </Link>
        </div>
      </div>
    </SupportShell>
  );
}
