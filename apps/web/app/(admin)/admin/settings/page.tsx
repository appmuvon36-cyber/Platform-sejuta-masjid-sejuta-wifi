'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { ModalCard } from '@sejuta/ui/ModalCard';
import {
  Bell,
  ChevronRight,
  Globe,
  KeyRound,
  LogOut,
  Palette,
  Sliders,
  User,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function AdminSettingsPage() {
  const router = useRouter();
  const {
    adminSession,
    platformConfig,
    updatePlatformConfig,
    theme,
    toggleTheme,
    showToast,
  } = useApp();
  const { logout } = useAuth();

  const [modalKey, setModalKey] = useState<'PROFIL' | 'CONFIG' | 'API' | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const [target, setTarget] = useState(String(platformConfig.defaultInterestTarget));
  const [months, setMonths] = useState(String(platformConfig.freeWifiMonths));
  const [requireMfa, setRequireMfa] = useState(platformConfig.requireMfaForAdminAndFinance);
  const [autoAssign, setAutoAssign] = useState(platformConfig.autoAssignEligibleIsp);
  const [reason, setReason] = useState('');

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      showToast('Alasan perubahan konfigurasi global wajib diisi untuk jejak audit.');
      return;
    }
    updatePlatformConfig(
      {
        defaultInterestTarget: Number(target) || 20,
        freeWifiMonths: Number(months) || 12,
        requireMfaForAdminAndFinance: requireMfa,
        autoAssignEligibleIsp: autoAssign,
      },
      reason.trim()
    );
    setReason('');
    setModalKey(null);
  };

  return (
    <AdminShell title="Pengaturan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-[#102F60] dark:text-white truncate">
              {adminSession.adminName}
            </p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{adminSession.email}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {[
            { label: 'Profil & Organisasi Platform', icon: User, onClick: () => setModalKey('PROFIL') },
            {
              label: 'Manajemen Role & Akses',
              icon: Users,
              onClick: () => router.push('/admin/users'),
            },
            { label: 'Konfigurasi Sistem', icon: Sliders, onClick: () => setModalKey('CONFIG') },
            { label: 'Integrasi & API', icon: KeyRound, onClick: () => setModalKey('API') },
            {
              label: 'Preferensi Notifikasi',
              icon: Bell,
              onClick: () => router.push('/admin/support'),
            },
            {
              label: 'Tema & Tampilan',
              value: theme === 'dark' ? 'Gelap' : 'Terang',
              icon: Palette,
              onClick: toggleTheme,
            },
            {
              label: 'Bahasa',
              value: 'Indonesia',
              icon: Globe,
              onClick: () => showToast('Bahasa aktif: Indonesia'),
            },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick}
                className="w-full min-h-[52px] px-4 flex items-center justify-between gap-3 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] text-left"
              >
                <span className="inline-flex items-center gap-3 text-xs font-bold text-[#102F60] dark:text-white">
                  <Icon className="w-4 h-4 text-[#15803D]" />
                  {row.label}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#5B6474] dark:text-slate-300">
                  {row.value && <span>{row.value}</span>}
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="w-full min-h-[48px] rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#142646] text-[#B91C1C] dark:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      <ModalCard
        open={modalKey === 'PROFIL'}
        onClose={() => setModalKey(null)}
        title="Profil & Organisasi Platform"
      >
        <div className="text-xs space-y-2">
          <p>
            <strong>Nama Admin:</strong> {adminSession.adminName}
          </p>
          <p>
            <strong>Email:</strong> {adminSession.email}
          </p>
          <p>
            <strong>Status MFA:</strong> {adminSession.mfaVerified ? 'Terverifikasi (Passkey & OTP)' : 'Menunggu'}
          </p>
        </div>
      </ModalCard>

      <ModalCard
        open={modalKey === 'CONFIG'}
        onClose={() => setModalKey(null)}
        title="Konfigurasi Sistem Global"
        subtitle="Parameter inti kampanye & keamanan platform"
      >
        <form onSubmit={handleSaveConfig} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Target Minat Default</label>
              <input
                type="number"
                min={5}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Durasi WiFi Gratis (Bulan)</label>
              <input
                type="number"
                min={1}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
            <input
              type="checkbox"
              checked={requireMfa}
              onChange={(e) => setRequireMfa(e.target.checked)}
              className="accent-[#15803D]"
            />
            <span>Wajibkan MFA untuk Team Official Sejuta Masjid Sejuta Wifi &amp; Tim Finance</span>
          </label>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
            <input
              type="checkbox"
              checked={autoAssign}
              onChange={(e) => setAutoAssign(e.target.checked)}
              className="accent-[#15803D]"
            />
            <span>Aktifkan Rekomendasi Auto-Assign ISP Wilayah</span>
          </label>

          <div>
            <label className="block font-bold mb-1">Alasan Perubahan Konfigurasi *</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Wajib dicatat di audit log..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Konfigurasi Global
          </button>
        </form>
      </ModalCard>

      <ModalCard
        open={modalKey === 'API'}
        onClose={() => setModalKey(null)}
        title="Integrasi & API Platform"
        subtitle="Status gerbang layanan eksternal"
      >
        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
            <span>Google Maps Platform</span>
            <strong className="text-[#15803D]">Terhubung</strong>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
            <span>Webhook Aktivasi ISP Mitra</span>
            <strong className="text-[#15803D]">Aktif (TLS 1.3)</strong>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
            <span>Gerbang Mutasi Bank / Virtual Account</span>
            <strong className="text-[#15803D]">Sinkron</strong>
          </div>
        </div>
      </ModalCard>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Portal Team Official Sejuta Masjid Sejuta Wifi?"
        description="Anda akan diarahkan ke halaman masuk Control Plane."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/admin/login'));
          setLogoutOpen(false);
        }}
      />
    </AdminShell>
  );
}
