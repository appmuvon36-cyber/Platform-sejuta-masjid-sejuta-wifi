'use client';

import { AccountSecurityPanel } from '@/components/auth/AccountSecurityPanel';
import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import {
  Bell,
  ChevronRight,
  Info,
  LogOut,
  Palette,
  User,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function CampaignSettingsPage() {
  const router = useRouter();
  const { theme, toggleTheme, campaignSession } = useApp();
  const { logout } = useAuth();

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <CampaignShell title="Pengaturan" showBack backHref="/campaign/dashboard">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Settings Rows (Screen 15) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#102F60] dark:text-white">Profil Akun</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-400 truncate">
                  {campaignSession.adminName} • {campaignSession.roleLabel}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => router.push('/campaign/notifications')}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#102F60] dark:text-white">Notifikasi</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-400 truncate">
                  Pembaruan kampanye dari platform
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0">
                <Palette className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#102F60] dark:text-white">Tampilan</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">
                  {theme === 'dark' ? 'Gelap' : 'Terang'} (ketuk untuk ubah)
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setAboutModalOpen(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#102F60] dark:text-slate-200 flex items-center justify-center shrink-0">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#102F60] dark:text-white">Tentang Aplikasi</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Versi 1.0.0</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>
        </section>

        <AccountSecurityPanel />

        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="w-full min-h-[48px] rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#142646] text-[#B91C1C] dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      {/* Modal Profil Akun */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Profil Akun Koordinator</h2>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Name and role come from the authenticated account; roles are granted server-side. */}
            <dl className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <dt className="text-xs text-[#5B6474] dark:text-slate-400">Nama</dt>
                <dd className="font-bold text-[#102F60] dark:text-white">{campaignSession.adminName}</dd>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <dt className="text-xs text-[#5B6474] dark:text-slate-400">Peran</dt>
                <dd className="font-bold text-[#102F60] dark:text-white">{campaignSession.roleLabel}</dd>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <dt className="text-xs text-[#5B6474] dark:text-slate-400">Cakupan</dt>
                <dd className="font-bold text-[#102F60] dark:text-white">{campaignSession.regionScope}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Modal Tentang Aplikasi */}
      {aboutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Tentang Aplikasi</h2>
              <button type="button" onClick={() => setAboutModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              <strong>Sejuta Masjid, Sejuta WiFi — Campaign Management (v1.0.0)</strong>. Modul pengelola kampanye terpadu untuk verifikasi target 20 rumah tangga, koordinasi ISP, dan pelaporan transparan non-donasi.
            </p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Akun?"
        description="Anda akan keluar dari sesi Campaign Management."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/campaign/login'));
          setLogoutOpen(false);
        }}
      />
    </CampaignShell>
  );
}
