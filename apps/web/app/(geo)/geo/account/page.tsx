'use client';

import { AccountSecurityPanel } from '@/components/auth/AccountSecurityPanel';
import { ProfileNameForm } from '@/components/auth/ProfileNameForm';
import { GeoShell } from '@/components/geo/GeoShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { Bell, ChevronRight, LifeBuoy, LogOut, Palette, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function GeoAccountPage() {
  const router = useRouter();
  const { theme, toggleTheme, geoSession } = useApp();
  const { logout } = useAuth();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const rows = [
    { href: '/geo/notifications', label: 'Notifikasi', icon: Bell },
    { href: '/support/tickets', label: 'Tiket Bantuan', icon: LifeBuoy },
  ];

  return (
    <GeoShell title="Akun & Pengaturan" showBack backHref="/geo/dashboard">
      <div className="max-w-2xl mx-auto space-y-5">
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="font-extrabold text-base text-[#102F60] dark:text-white truncate">{geoSession.analystName}</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
              {geoSession.email} • {geoSession.roleLabel}
            </p>
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 shadow-xs">
          <ProfileNameForm />
        </section>

        <AccountSecurityPanel />

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] overflow-hidden shadow-xs">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <Link key={row.href} href={row.href} className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]">
                <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
                  <Icon className="w-5 h-5 text-[#15803D]" />
                  {row.label}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5B6474]" />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Palette className="w-5 h-5 text-[#B45309]" />
              Tema
            </span>
            <span className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">{theme === 'dark' ? 'Gelap' : 'Terang'}</span>
          </button>
        </section>

        <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
          Lingkup wilayah dan akses tim analitik diatur tim platform melalui pengelolaan peran dan akses.
        </p>

        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="w-full min-h-[48px] rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#142646] text-[#B91C1C] dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Geo & Network Intelligence?"
        description="Sesi analitik geospasial akan ditutup."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/geo/login'));
          setLogoutOpen(false);
        }}
      />
    </GeoShell>
  );
}
