'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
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
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function FinanceAccountPage() {
  const router = useRouter();
  const { financeSession, theme, toggleTheme, showToast } = useApp();
  const { logout } = useAuth();
  const [modalKey, setModalKey] = useState<'PROFIL' | 'PENGGUNA' | 'KEAMANAN' | 'TENTANG' | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <FinanceShell title="Akun & Pengaturan" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-[#102F60] dark:text-white truncate">
              {financeSession.officerName}
            </p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{financeSession.email}</p>
            <p className="text-xs font-bold text-[#15803D] dark:text-emerald-400">
              {financeSession.roleLabel}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {[
            { label: 'Profil Saya', icon: User, onClick: () => setModalKey('PROFIL') },
            {
              label: 'Manajemen Pengguna',
              sub: 'Kelola akses dan peran',
              icon: Users,
              onClick: () => setModalKey('PENGGUNA'),
            },
            {
              label: 'Preferensi Notifikasi',
              icon: Bell,
              onClick: () => router.push('/finance/notifications'),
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
            {
              label: 'Keamanan Akun',
              sub: 'Ubah kata sandi & 2FA',
              icon: Lock,
              onClick: () => setModalKey('KEAMANAN'),
            },
            {
              label: 'Tentang Aplikasi',
              sub: 'Versi 1.0.0',
              icon: Info,
              onClick: () => setModalKey('TENTANG'),
            },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 text-[#15803D] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#102F60] dark:text-white">{row.label}</p>
                    {row.sub && (
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">{row.sub}</p>
                    )}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#5B6474] dark:text-slate-300 shrink-0">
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
            ? 'Profil Petugas Keuangan'
            : modalKey === 'PENGGUNA'
            ? 'Manajemen Pengguna & Peran'
            : modalKey === 'KEAMANAN'
            ? 'Keamanan Akun & 2FA'
            : 'Tentang Aplikasi'
        }
      >
        {modalKey === 'PROFIL' && (
          <div className="text-xs space-y-2">
            <p>
              <strong>Nama:</strong> {financeSession.officerName}
            </p>
            <p>
              <strong>Email:</strong> {financeSession.email}
            </p>
            <p>
              <strong>Unit:</strong> {financeSession.roleLabel}
            </p>
          </div>
        )}
        {modalKey === 'PENGGUNA' && (
          <div className="text-xs space-y-2">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Staf Keuangan A</span>
              <strong className="text-[#1769C2]">Maker</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Manajer Keuangan B</span>
              <strong className="text-[#15803D]">Checker / Approver</strong>
            </div>
          </div>
        )}
        {modalKey === 'KEAMANAN' && (
          <div className="text-xs space-y-2">
            <p className="leading-relaxed">
              Autentikasi Dua Faktor (2FA) wajib aktif untuk seluruh aksi pencatatan payout, persetujuan invoice, dan koreksi buku besar.
            </p>
            <button
              type="button"
              onClick={() => {
                showToast('Verifikasi 2FA terkonfirmasi aktif.');
                setModalKey(null);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#15803D] text-white font-bold"
            >
              Perbarui Kunci Keamanan
            </button>
          </div>
        )}
        {modalKey === 'TENTANG' && (
          <p className="text-xs leading-relaxed">
            Portal Finance Management — Sejuta Masjid, Sejuta WiFi (Versi 1.0.0). Mendukung pembukuan append-only, dana terikat CSR, dan persetujuan payout dual-control.
          </p>
        )}
      </ModalCard>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Finance Management?"
        description="Anda akan diarahkan kembali ke halaman masuk Finance Management."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/finance/login'));
          setLogoutOpen(false);
        }}
      />
    </FinanceShell>
  );
}
