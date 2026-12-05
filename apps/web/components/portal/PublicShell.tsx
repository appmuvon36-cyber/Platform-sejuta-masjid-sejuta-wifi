'use client';

import { useNotifications } from '@/lib/notifications/NotificationsContext';
import { useApp } from '@/lib/store/AppContext';
import { BrandLogo } from '@sejuta/ui/BrandLogo';
import { PWAInstallButton } from '@sejuta/ui/PWAInstallButton';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  Compass,
  FileCheck2,
  Handshake,
  Headphones,
  HelpCircle,
  Home,
  Info,
  Map as MapIcon,
  Megaphone,
  Menu,
  Moon,
  Newspaper,
  Router,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  User,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';

export function PublicShell({
  children,
  title,
  showBack = false,
  backHref = '/',
}: {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
  backHref?: string;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme, householdUser } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { unread: unreadCount } = useNotifications();

  const bottomNav = [
    { href: '/', label: 'Beranda', icon: Home },
    { href: '/direktori', label: 'Direktori', icon: Search },
    { href: '/kampanye', label: 'Kampanye', icon: Send },
    { href: '/program', label: 'Program', icon: Wifi },
    { href: '/akun', label: 'Akun', icon: User },
  ];

  const desktopLinks = [
    { href: '/', label: 'Beranda' },
    { href: '/direktori', label: 'Direktori Masjid' },
    { href: '/peta', label: 'Peta' },
    { href: '/kampanye', label: 'Kampanye' },
    { href: '/artikel', label: 'Artikel' },
    { href: '/program', label: 'Program' },
    { href: '/tracking', label: 'Lacak Status' },
  ];

  return (
    <div className="min-h-screen overflow-x-clip flex flex-col bg-[#F5F7FA] dark:bg-[#0A1628] text-[#172033] dark:text-slate-100 pb-20 md:pb-0">
      {/* Top Bar */}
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
            ) : null}

            {showBack && title ? (
              <h1 className="text-sm sm:text-lg font-extrabold text-[#102F60] dark:text-white truncate">
                {title}
              </h1>
            ) : (
              <BrandLogo href="/" />
            )}
          </div>

          <nav className="hidden lg:flex items-center gap-1">
            {desktopLinks.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold transition ${
                    active
                      ? 'bg-[#EBF5FB] text-[#102F60] dark:bg-[#142646] dark:text-[#56B8E8]'
                      : 'text-[#5B6474] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <Link
              href="/mosque/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold min-h-[40px]"
            >
              <Building2 className="w-3.5 h-3.5" />
              Portal Masjid
            </Link>

            <Link
              href="/notifikasi"
              aria-label="Notifikasi"
              className="relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102F60] dark:text-white"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#B91C1C]" />
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ubah mode terang atau gelap"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102F60] dark:text-white"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102F60] dark:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full min-w-0 max-w-[1200px] mx-auto px-3 sm:px-4 py-4 sm:py-5">{children}</main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0F1F3A] mt-10">
        <div className="max-w-[1200px] mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5B6474] dark:text-slate-400">
          <div className="flex items-center gap-3">
            <img src="/logo-icon.png" alt="Logo" referrerPolicy="no-referrer" className="w-7 h-7 object-contain" />
            <span>
              <strong className="text-[#102F60] dark:text-white">Sejuta Masjid, Sejuta WiFi</strong> — Dari Umat, Untuk Umat. Platform bukan donasi uang dan bukan ISP.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/artikel" className="hover:underline text-[#15803D] dark:text-emerald-400">Artikel (20)</Link>
            <Link href="/cara-kerja" className="hover:underline">Cara Kerja</Link>
            <Link href="/faq" className="hover:underline">FAQ</Link>
            <Link href="/tentang" className="hover:underline">Tentang Kami</Link>
            <Link href="/hubungi" className="hover:underline">Hubungi Kami</Link>
            <Link href="/campaign/dashboard" className="hover:underline text-[#1769C2] dark:text-[#56B8E8]">Portal Campaign</Link>
            <Link href="/partner/dashboard" className="hover:underline text-[#102F60] dark:text-slate-200">Portal ISP</Link>
            <Link href="/sponsor/dashboard" className="hover:underline text-[#15803D] dark:text-emerald-400">Sponsor &amp; CSR</Link>
            <Link href="/geo/dashboard" className="hover:underline text-[#1769C2] dark:text-[#56B8E8]">Geo &amp; Network</Link>
            <Link href="/finance/dashboard" className="hover:underline text-[#15803D] dark:text-emerald-400">Finance</Link>
            <Link href="/support/dashboard" className="hover:underline text-[#102F60] dark:text-slate-200">Support</Link>
            <Link href="/admin/dashboard" className="hover:underline text-[#102F60] dark:text-slate-200">Super Admin</Link>
            <Link href="/install" className="hover:underline text-[#15803D] dark:text-emerald-400">Pasang PWA</Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0F1F3A]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E3A5F]"
      >
        <div className="grid grid-cols-5 h-16">
          {bottomNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  active
                    ? 'text-[#15803D] dark:text-emerald-400'
                    : 'text-[#5B6474] dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Slide-over Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-[85vw] sm:max-w-xs bg-white dark:bg-[#0F1F3A] h-full p-5 flex flex-col justify-between overflow-y-auto shadow-2xl border-l border-[#E2E8F0] dark:border-[#1E3A5F]">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#EBF5FB] dark:bg-[#142646] text-[#1769C2] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">
                      {householdUser.name}
                    </p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-400">Kelola partisipasi Anda</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Tutup menu"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                {[
                  { href: '/', label: 'Beranda', icon: Home },
                  { href: '/direktori', label: 'Direktori Masjid', icon: Search },
                  { href: '/peta', label: 'Peta Masjid', icon: Compass },
                  { href: '/kampanye', label: 'Kampanye Program', icon: Send },
                  { href: '/daftar-minat', label: 'Daftar Internet Rumah', icon: FileCheck2 },
                  { href: '/tracking', label: 'Lacak Status Minat', icon: Info },
                  { href: '/artikel', label: 'Artikel Program (20)', icon: BookOpen },
                  { href: '/berita', label: 'Berita & Edukasi', icon: Newspaper },
                  { href: '/galeri', label: 'Galeri Kegiatan', icon: Info },
                  { href: '/informasi', label: 'Pusat Informasi', icon: HelpCircle },
                  { href: '/faq', label: 'Bantuan & FAQ', icon: HelpCircle },
                  { href: '/tentang', label: 'Tentang Program', icon: Info },
                  { href: '/pengaturan', label: 'Pengaturan & Privasi', icon: Settings },
                ].map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-[#142646]"
                    >
                      <Icon className="w-4 h-4 text-[#1769C2]" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B6474] dark:text-slate-400 px-1">
                  Portal Mitra & Pengelola
                </p>
                <Link
                  href="/mosque/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold"
                >
                  <Building2 className="w-4 h-4" />
                  Portal Pengelolaan Masjid
                </Link>
                <Link
                  href="/campaign/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-xs font-bold"
                >
                  <Megaphone className="w-4 h-4" />
                  Portal Campaign Management
                </Link>
                <Link
                  href="/partner/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl border border-[#102F60] dark:border-[#56B8E8] text-[#102F60] dark:text-[#56B8E8] text-xs font-bold"
                >
                  <Router className="w-4 h-4" />
                  Portal ISP Partner
                </Link>
                <div className="grid grid-cols-1 gap-1.5 pt-1">
                  <Link
                    href="/sponsor/dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:border-[#15803D]"
                  >
                    <Handshake className="w-4 h-4 text-[#15803D]" />
                    Sponsorship &amp; CSR
                  </Link>
                  <Link
                    href="/geo/dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:border-[#1769C2]"
                  >
                    <MapIcon className="w-4 h-4 text-[#1769C2]" />
                    Geographic &amp; Network
                  </Link>
                  <Link
                    href="/finance/dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:border-[#15803D]"
                  >
                    <Wallet className="w-4 h-4 text-[#15803D]" />
                    Finance Management
                  </Link>
                  <Link
                    href="/support/dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:border-[#1769C2]"
                  >
                    <Headphones className="w-4 h-4 text-[#1769C2]" />
                    Notification &amp; Support
                  </Link>
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl border border-[#102F60]/30 dark:border-[#56B8E8]/40 bg-[#F5F7FA] dark:bg-[#142646] text-xs font-extrabold text-[#102F60] dark:text-white hover:border-[#15803D]"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#102F60] dark:text-[#56B8E8]" />
                    Super Admin Control Plane
                  </Link>
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3">
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 space-y-2">
                <p className="text-xs font-bold text-[#102F60] dark:text-white">Install Aplikasi</p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-300">
                  Pasang sebagai aplikasi PWA di perangkat Anda.
                </p>
                <PWAInstallButton className="w-full" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
