'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { ModalCard } from '@sejuta/ui/ModalCard';
import {
  Bell,
  ChevronRight,
  Globe,
  Info,
  Lock,
  LogOut,
  Palette,
  User,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SupportAccountPage() {
  const router = useRouter();
  const { supportSession, theme, toggleTheme, showToast } = useApp();
  const { logout } = useAuth();
  const [modalKey, setModalKey] = useState<'PROFIL' | 'SANDI' | 'TENTANG' | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <SupportShell title="Akun & Pengaturan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-[#102F60] dark:text-white truncate">
              {supportSession.userName}
            </p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
              {supportSession.unitLabel}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {[
            { label: 'Profil Saya', icon: User, onClick: () => setModalKey('PROFIL') },
            { label: 'Ganti Kata Sandi', icon: Lock, onClick: () => setModalKey('SANDI') },
            {
              label: 'Preferensi Notifikasi',
              icon: Bell,
              onClick: () => router.push('/support/settings'),
            },
            {
              label: 'Bahasa',
              value: 'Indonesia',
              icon: Globe,
              onClick: () => showToast('Bahasa aktif: Indonesia'),
            },
            {
              label: 'Tema Tampilan',
              value: theme === 'dark' ? 'Gelap' : 'Terang',
              icon: Palette,
              onClick: toggleTheme,
            },
            { label: 'Tentang Aplikasi', icon: Info, onClick: () => setModalKey('TENTANG') },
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
        open={modalKey !== null}
        onClose={() => setModalKey(null)}
        title={
          modalKey === 'PROFIL'
            ? 'Profil Pengguna'
            : modalKey === 'SANDI'
            ? 'Ganti Kata Sandi'
            : 'Tentang Notification & Support'
        }
      >
        {modalKey === 'PROFIL' && (
          <div className="text-xs space-y-2">
            <p>
              <strong>Nama:</strong> {supportSession.userName}
            </p>
            <p>
              <strong>Unit / Organisasi:</strong> {supportSession.unitLabel}
            </p>
          </div>
        )}
        {modalKey === 'SANDI' && (
          <div className="text-xs space-y-3">
            <p>Kirim tautan pembaruan kata sandi ke email terdaftar akun pengurus Anda.</p>
            <button
              type="button"
              onClick={() => {
                showToast('Tautan pembaruan kata sandi terkirim.');
                setModalKey(null);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#15803D] text-white font-bold"
            >
              Kirim Tautan
            </button>
          </div>
        )}
        {modalKey === 'TENTANG' && (
          <p className="text-xs leading-relaxed">
            Portal Notification &amp; Support — Sejuta Masjid, Sejuta WiFi (Versi 1.0.0). Pusat notifikasi real-time, pelacakan tiket, live chat, dan pemantauan status layanan platform.
          </p>
        )}
      </ModalCard>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Notification & Support?"
        description="Anda akan diarahkan ke halaman masuk Notification & Support."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/support/login'));
          setLogoutOpen(false);
        }}
      />
    </SupportShell>
  );
}
