'use client';

import { PortalGuard } from '@/components/auth/PortalGuard';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNotifications } from '@/lib/notifications/NotificationsContext';
import { useApp } from '@/lib/store/AppContext';
import { BrandLogo } from '@sejuta/ui/BrandLogo';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  Compass,
  Download,
  Globe,
  Home,
  Layers,
  LogOut,
  Map,
  MapPin,
  Menu,
  Moon,
  Radio,
  Sparkles,
  Sun,
  Target,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useState } from 'react';

function GeoShellContent({
  children,
  title,
  showBack = false,
  backHref = '/geo/dashboard',
}: {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
  backHref?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, geoSession } = useApp();
  const { logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const { unread: unreadCount } = useNotifications();

  const bottomNav = [
    { href: '/geo/dashboard', label: 'Beranda', icon: Home },
    { href: '/geo/map', label: 'Peta', icon: Map },
    { href: '/geo/feasibility', label: 'Analisis', icon: Activity },
    { href: '/geo/priorities', label: 'Wilayah', icon: MapPin },
    { href: '/geo/reports', label: 'Laporan', icon: BarChart3 },
  ];

  const sideLinks = [
    { href: '/geo/dashboard', label: 'Ringkasan Nasional', sub: 'Overview geospasial Indonesia', icon: Home },
    { href: '/geo/map', label: 'Peta Sebaran Masjid', sub: 'Google Maps & masjid terdekat', icon: Map },
    { href: '/geo/coverage', label: 'Cakupan Jaringan', sub: 'Internet, ISP, Fiber & Seluler', icon: Layers },
    { href: '/geo/feasibility', label: 'Analisis Kelayakan', sub: 'Skor & indikator kesiapan lokasi', icon: Activity },
    { href: '/geo/priorities', label: 'Potensi & Prioritas', sub: 'Peringkat wilayah P1/P2/P3', icon: Target },
    { href: '/geo/isp-comparison', label: 'Perbandingan ISP', sub: 'Cakupan & rentang kecepatan', icon: Radio },
    { href: '/geo/needs', label: 'Analisis Kebutuhan', sub: 'Gap coverage & estimasi titik', icon: Compass },
    { href: '/geo/recommendations', label: 'Rekomendasi Program', sub: 'Rencana perluasan & CSR', icon: Sparkles },
    { href: '/geo/reports', label: 'Laporan & Insight', sub: 'Target vs realisasi wilayah', icon: BarChart3 },
    { href: '/geo/export', label: 'Ekspor & Unduh Data', sub: 'Dataset agregat non-PII', icon: Download },
    { href: '/geo/notifications', label: 'Notifikasi', sub: 'Pembaruan cakupan & prioritas', icon: Bell },
    { href: '/geo/account', label: 'Akun & Pengaturan', sub: 'Tim analitik & preferensi', icon: User },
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
              <BrandLogo href="/geo/dashboard" />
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
              href="/geo/notifications"
              aria-label="Notifikasi Geo & Network"
              className="relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#B91C1C]" />}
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
              aria-label="Menu Geo & Network"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-4 py-4 sm:py-5 flex gap-6">
        <aside className="hidden md:flex flex-col w-64 shrink-0 gap-2">
          <div className="rounded-2xl bg-[#102F60] text-white p-4 space-y-1">
            <p className="text-[11px] font-semibold text-[#56B8E8] uppercase tracking-wider">
              Geo &amp; Network Intelligence
            </p>
            <p className="font-bold text-sm truncate">{geoSession.analystName}</p>
            <p className="text-xs text-slate-300 truncate">{geoSession.roleLabel}</p>
          </div>

          <nav className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-2 space-y-1">
            {sideLinks.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== '/geo/dashboard' && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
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
        </aside>

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      <nav
        aria-label="Navigasi Geo & Network"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0F1F3A]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E3A5F]"
      >
        <div className="grid grid-cols-5 h-16">
          {bottomNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/geo/dashboard' && pathname.startsWith(`${item.href}/`));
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
                  <p className="font-bold text-sm truncate">{geoSession.analystName}</p>
                  <p className="text-xs text-emerald-300 truncate">{geoSession.email}</p>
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
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition ${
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
        title="Keluar dari Geo & Network Intelligence?"
        description="Sesi analitik geospasial akan ditutup dan Anda diarahkan ke halaman masuk."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/geo/login'));
          setLogoutConfirmOpen(false);
        }}
      />
    </div>
  );
}

export function GeoShell(props: React.ComponentProps<typeof GeoShellContent>) {
  return (
    <PortalGuard portal="geo">
      <GeoShellContent {...props} />
    </PortalGuard>
  );
}
