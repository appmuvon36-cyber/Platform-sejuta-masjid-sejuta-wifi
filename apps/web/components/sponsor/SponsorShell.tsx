'use client';

import { ContentBoundary } from '@/components/portal/ContentBoundary';
import { PortalReturnBar, PortalSwitchList } from '@/components/portal/PortalSwitcher';
import { PortalGuard } from '@/components/auth/PortalGuard';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNotifications } from '@/lib/notifications/NotificationsContext';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import { getSponsorOrganization } from '@sejuta/api-client';
import { BrandLogo } from '@sejuta/ui/BrandLogo';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  FileText,
  Globe,
  HandHeart,
  Home,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useState } from 'react';

function SponsorShellContent({
  children,
  title,
  showBack = false,
  backHref = '/sponsor/dashboard',
}: {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
  backHref?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, sponsorSession } = useApp();
  const organization = useResource((signal) => getSponsorOrganization(signal), [], sponsorSession.loggedIn);
  const sponsorName = organization.data?.display_name ?? '';
  const verified = organization.data?.verification_status === 'verified';
  const { logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const { unread: unreadCount } = useNotifications();

  const bottomNav = [
    { href: '/sponsor/dashboard', label: 'Beranda', icon: Home },
    { href: '/sponsor/programs', label: 'Program', icon: HandHeart },
    { href: '/sponsor/monitoring', label: 'Realisasi', icon: Activity },
    { href: '/sponsor/reports', label: 'Laporan', icon: FileText },
    { href: '/sponsor/account', label: 'Akun', icon: User },
  ];

  const sideLinks = [
    { href: '/sponsor/dashboard', label: 'Dashboard Sponsor', sub: 'Ringkasan realisasi & dampak', icon: Home },
    { href: '/sponsor/programs', label: 'Daftar Program', sub: 'Perjanjian & pengajuan program', icon: HandHeart },
    { href: '/sponsor/monitoring', label: 'Monitoring Realisasi', sub: 'Masjid & layanan yang didanai', icon: Building2 },
    { href: '/sponsor/impact', label: 'Dampak & Manfaat', sub: 'Penerima manfaat agregat', icon: Sparkles },
    { href: '/sponsor/reports', label: 'Laporan & Publikasi', sub: 'Laporan dampak resmi', icon: BarChart3 },
    { href: '/sponsor/notifications', label: 'Notifikasi', sub: 'Verifikasi program & update', icon: Bell },
    { href: '/sponsor/account', label: 'Akun & Pengaturan', sub: 'Organisasi, tim & keamanan', icon: User },
  ];

  return (
    <div className="min-h-screen overflow-x-clip flex flex-col bg-[#F5F7FA] dark:bg-[#0A1628] text-[#172033] dark:text-slate-100 pb-20 md:pb-0">
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0F1F3A]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            {showBack ? (
              <Link
                href={backHref}
                aria-label="Kembali"
                className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102F60] dark:text-white shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
            ) : (
              <BrandLogo href="/sponsor/dashboard" />
            )}
            {showBack && title && (
              <h1 className="text-sm sm:text-lg font-extrabold text-[#102F60] dark:text-white truncate">
                {title}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#15803D]" />
              Portal Publik
            </Link>

            <Link
              href="/sponsor/notifications"
              aria-label="Notifikasi Sponsor"
              className="relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#B91C1C]" />
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ubah tema"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Menu Sponsorship & CSR"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>
      <PortalReturnBar current="sponsor" />

      <div className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-4 py-4 sm:py-5 flex gap-6">
        <aside className="hidden md:flex flex-col w-64 shrink-0 gap-2">
          <div className="rounded-2xl bg-[#102F60] text-white p-4 space-y-1.5">
            <p className="text-[11px] font-semibold text-[#56B8E8] uppercase tracking-wider">
              Sponsorship &amp; CSR
            </p>
            <p className="font-bold text-sm truncate">{sponsorName}</p>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              {verified ? 'Sponsor Terverifikasi' : 'Menunggu Verifikasi'}
            </span>
          </div>

          <nav className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-2 space-y-1">
            {sideLinks.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== '/sponsor/dashboard' && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                    active
                      ? 'bg-[#15803D] text-white'
                      : 'text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <PortalSwitchList current="sponsor" variant="sidebar" />
        </aside>

        <main className="flex-1 min-w-0"><ContentBoundary>{children}</ContentBoundary></main>
      </div>

      <nav
        aria-label="Navigasi Sponsorship & CSR"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0F1F3A]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E3A5F]"
      >
        <div className="grid grid-cols-5 h-16">
          {bottomNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/sponsor/dashboard' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  active ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#5B6474] dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-[85vw] sm:max-w-xs bg-[#102F60] text-white h-full flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div>
              <div className="p-5 border-b border-white/15 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{sponsorName}</p>
                  <p className="text-xs text-emerald-300 truncate">
                    {sponsorSession.userName} • {sponsorSession.roleLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-3 bg-white dark:bg-[#0F1F3A] text-[#172033] dark:text-slate-100 space-y-1">
                {sideLinks.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                        active
                          ? 'bg-[#ECFDF5] text-[#15803D] dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'hover:bg-[#F5F7FA] dark:hover:bg-[#142646]'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold leading-tight">{item.label}</p>
                        <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">{item.sub}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
            <div className="p-4 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-2 bg-white dark:bg-[#0F1F3A] text-[#172033] dark:text-white">
              <PortalSwitchList current="sponsor" onNavigate={() => setMenuOpen(false)} />
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Globe className="w-4 h-4 text-[#1769C2]" />
                Kembali ke Portal Publik
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setLogoutConfirmOpen(true);
                }}
                className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl border border-red-200 dark:border-red-900/60 text-xs font-bold text-[#B91C1C] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="w-4 h-4" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={logoutConfirmOpen}
        title="Keluar dari Portal Sponsorship & CSR?"
        description="Sesi partner sponsor Anda akan ditutup dan diarahkan ke halaman masuk."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/sponsor/login'));
          setLogoutConfirmOpen(false);
        }}
      />
    </div>
  );
}

export function SponsorShell(props: React.ComponentProps<typeof SponsorShellContent>) {
  return (
    <PortalGuard portal="sponsor">
      <SponsorShellContent {...props} />
    </PortalGuard>
  );
}
