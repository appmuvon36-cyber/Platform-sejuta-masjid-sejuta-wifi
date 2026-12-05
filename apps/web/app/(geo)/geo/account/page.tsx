'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { ModalCard } from '@sejuta/ui/ModalCard';
import {
  Bell,
  ChevronRight,
  Globe,
  LogOut,
  Palette,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function GeoAccountPage() {
  const router = useRouter();
  const { geoSession, theme, toggleTheme, showToast } = useApp();
  const { logout } = useAuth();
  const [modalKey, setModalKey] = useState<'PROFIL' | 'TIM' | 'LANJUTAN' | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <GeoShell title="Akun & Pengaturan" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-[#102F60] dark:text-white truncate">
              {geoSession.analystName}
            </p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{geoSession.email}</p>
            <p className="text-xs font-bold text-[#15803D] dark:text-emerald-400">{geoSession.roleLabel}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {[
            { label: 'Profil Saya', icon: User, onClick: () => setModalKey('PROFIL') },
            { label: 'Manajemen Akses Tim', icon: Users, onClick: () => setModalKey('TIM') },
            {
              label: 'Preferensi Notifikasi',
              icon: Bell,
              onClick: () => router.push('/geo/notifications'),
            },
            {
              label: 'Bahasa',
              value: 'Indonesia',
              icon: Globe,
              onClick: () => showToast('Bahasa aktif: Indonesia'),
            },
            {
              label: 'Tema',
              value: theme === 'dark' ? 'Gelap' : 'Terang',
              icon: Palette,
              onClick: toggleTheme,
            },
            { label: 'Pengaturan Lanjutan', icon: Settings, onClick: () => setModalKey('LANJUTAN') },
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
            ? 'Profil Tim Analitik'
            : modalKey === 'TIM'
            ? 'Manajemen Akses Tim Geospasial'
            : 'Pengaturan Layer & Agregasi'
        }
      >
        {modalKey === 'PROFIL' && (
          <div className="text-xs space-y-2">
            <p>
              <strong>Nama:</strong> {geoSession.analystName}
            </p>
            <p>
              <strong>Email:</strong> {geoSession.email}
            </p>
            <p>
              <strong>Peran:</strong> {geoSession.roleLabel}
            </p>
          </div>
        )}
        {modalKey === 'TIM' && (
          <div className="text-xs space-y-2">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>{geoSession.analystName}</span>
              <strong className="text-[#15803D]">Lead Analyst</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Fajar Nugroho</span>
              <strong className="text-[#1769C2]">GIS Operator</strong>
            </div>
          </div>
        )}
        {modalKey === 'LANJUTAN' && (
          <p className="text-xs leading-relaxed">
            Pembatasan privasi otomatis aktif: koordinat rumah tangga warga tidak ditampilkan pada layer peta maupun dataset ekspor.
          </p>
        )}
      </ModalCard>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Geo & Network Intelligence?"
        description="Anda akan diarahkan ke halaman masuk."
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
