'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ApiErrorPanel } from '@/components/portal/ApiStates';
import { useAuth } from '@/lib/auth/AuthContext';
import { useResource } from '@/lib/api/useResource';
import { getPlatformOverview, listOperationalQueues } from '@sejuta/api-client';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  Compass,
  Contact,
  Handshake,
  Home,
  HousePlus,
  Network,
  Send,
  ShieldAlert,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

const numberFormat = new Intl.NumberFormat('id-ID');

export default function AdminDashboardPage() {
  const { me } = useAuth();
  const stats = useResource((signal) => getPlatformOverview(signal), []);
  const queues = useResource((signal) => listOperationalQueues(signal), []);
  const value = (n: number | undefined) => (n === undefined ? '-' : numberFormat.format(n));

  const modules = [
    { href: '/admin/users', label: 'Pengguna & Akses', icon: Users },
    { href: '/admin/organizations', label: 'Organisasi', icon: Building2 },
    { href: '/admin/isp', label: 'Verifikasi Mitra ISP', icon: Network },
    { href: '/admin/minat-warga', label: 'Master Data Minat Warga', icon: HousePlus },
    { href: '/admin/kontak-pengurus', label: 'Kontak Pengurus Masjid', icon: Contact },
    { href: '/admin/allocations', label: 'Orkestrasi ISP', icon: Network },
    { href: '/admin/campaigns', label: 'Kampanye & Aktivasi', icon: Send },
    { href: '/admin/geo', label: 'Peta & Jaringan', icon: Compass },
    { href: '/admin/sponsors', label: 'Sponsorship & CSR', icon: Handshake },
    { href: '/admin/finance', label: 'Keuangan & Payout', icon: Wallet },
    { href: '/admin/support', label: 'Notifikasi & Tiket', icon: Bell },
    { href: '/admin/operations', label: 'Operasional 24/7', icon: Activity },
    { href: '/admin/reports', label: 'Laporan Analitik', icon: BarChart3 },
    { href: '/admin/audit', label: 'Audit & Kepatuhan', icon: ShieldAlert },
  ];

  return (
    <AdminShell title="Control Plane">
      <div className="space-y-5">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
            Halo, {me?.actor.display_name || me?.actor.email || 'Admin'}
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">
            Berikut ringkasan seluruh platform.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Masjid Terverifikasi', value: value(stats.data?.verified_mosques), icon: Building2, href: '/admin/organizations' },
            { label: 'Minat Warga Valid', value: value(stats.data?.valid_interests), icon: Home, href: '/admin/minat-warga' },
            { label: 'Kampanye Terbuka', value: value(stats.data?.open_campaigns), icon: Send, href: '/admin/campaigns' },
            { label: 'WiFi Aktif', value: value(stats.data?.active_services), icon: Wifi, href: '/admin/allocations' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                href={kpi.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 hover:border-[#15803D]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                  {kpi.value}
                </p>
                <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">{kpi.label}</p>
              </Link>
            );
          })}
        </div>

        {stats.error ? <ApiErrorPanel error={stats.error} onRetry={stats.reload} /> : null}

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Antrean Kerja</h2>
          {queues.error ? (
            <ApiErrorPanel error={queues.error} onRetry={queues.reload} />
          ) : !queues.data ? (
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Memuat antrean...</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {queues.data.map((q) => (
                <Link
                  key={q.key}
                  href={q.link_path}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-center justify-between gap-2 text-xs hover:ring-1 hover:ring-[#15803D]"
                >
                  <span className="font-semibold text-[#102F60] dark:text-white">{q.label}</span>
                  <span className="inline-flex items-center gap-1">
                    <strong className={`tabular-nums ${q.count > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                      {numberFormat.format(q.count)}
                    </strong>
                    <ChevronRight className="w-4 h-4 text-[#5B6474]" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
            Pusat Kendali Modul Platform
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {modules.map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-2.5 hover:border-[#15803D]"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-[#102F60] dark:text-white leading-tight">
                    {m.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
