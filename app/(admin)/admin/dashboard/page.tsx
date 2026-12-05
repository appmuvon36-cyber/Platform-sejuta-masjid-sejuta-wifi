'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import { DonutGauge } from '@/packages/ui/PortalCharts';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Compass,
  FolderKanban,
  Handshake,
  Home,
  Network,
  Send,
  ShieldAlert,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

export default function AdminDashboardPage() {
  const { adminSession } = useApp();

  const segments = [
    { label: 'Aktif', value: 1820, color: '#15803D' },
    { label: 'Instalasi', value: 366, color: '#1769C2' },
    { label: 'Proses', value: 286, color: '#F59E0B' },
    { label: 'Rencana', value: 315, color: '#94A3B8' },
  ];

  const modules = [
    { href: '/admin/users', label: 'Pengguna & Akses', icon: Users },
    { href: '/admin/organizations', label: 'Organisasi', icon: Building2 },
    { href: '/admin/programs', label: 'Program Nasional', icon: FolderKanban },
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
            Halo, {adminSession.adminName}
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">
            Berikut ringkasan seluruh platform.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Masjid', value: '7.200', icon: Building2, href: '/admin/organizations' },
            { label: 'Rumah Tangga', value: '28.400', icon: Home, href: '/admin/campaigns' },
            { label: 'Kampanye', value: '2.350', icon: Send, href: '/admin/campaigns' },
            { label: 'WiFi Aktif', value: '1.820', icon: Wifi, href: '/admin/allocations' },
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

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
            Progres Program (Nasional)
          </h2>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <DonutGauge centerValue="76%" centerLabel="Nasional" segments={segments} />
            <div className="flex-1 w-full space-y-2 text-xs">
              {[
                { label: 'Aktif', count: '1.820', color: 'bg-[#15803D]' },
                { label: 'Instalasi', count: '366', color: 'bg-[#1769C2]' },
                { label: 'Proses', count: '286', color: 'bg-[#F59E0B]' },
                { label: 'Rencana', count: '315', color: 'bg-slate-400' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#5B6474] dark:text-slate-300">
                    <span className={`w-2.5 h-2.5 rounded-full ${row.color}`} />
                    {row.label}
                  </span>
                  <strong className="text-[#102F60] dark:text-white tabular-nums">{row.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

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
