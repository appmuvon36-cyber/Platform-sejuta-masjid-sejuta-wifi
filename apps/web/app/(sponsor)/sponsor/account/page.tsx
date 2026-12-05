'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { ModalCard } from '@sejuta/ui/ModalCard';
import {
  Bell,
  Building2,
  ChevronRight,
  Globe,
  Info,
  LogOut,
  Palette,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SponsorAccountPage() {
  const router = useRouter();
  const { sponsorOrg, updateSponsorOrgProfile, theme, toggleTheme, showToast } = useApp();
  const { logout } = useAuth();
  const [modalKey, setModalKey] = useState<'PROFIL' | 'TIM' | 'KEAMANAN' | 'TENTANG' | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const [orgEmail, setOrgEmail] = useState(sponsorOrg.email);
  const [orgPhone, setOrgPhone] = useState(sponsorOrg.phone);

  return (
    <SponsorShell title="Akun & Pengaturan" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-[#102F60] dark:text-white truncate">{sponsorOrg.name}</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">{sponsorOrg.supportTypeLabel}</p>
            <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-[#15803D] dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              Terverifikasi
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {[
            { label: 'Profil Organisasi', icon: Building2, onClick: () => setModalKey('PROFIL') },
            { label: 'Tim & Akses', icon: Users, onClick: () => setModalKey('TIM') },
            {
              label: 'Preferensi Notifikasi',
              icon: Bell,
              onClick: () => router.push('/sponsor/notifications'),
            },
            {
              label: 'Bahasa',
              value: 'Indonesia',
              icon: Globe,
              onClick: () => showToast('Bahasa aktif: Bahasa Indonesia'),
            },
            {
              label: 'Tema',
              value: theme === 'dark' ? 'Gelap' : 'Terang',
              icon: Palette,
              onClick: toggleTheme,
            },
            { label: 'Keamanan Akun', icon: Shield, onClick: () => setModalKey('KEAMANAN') },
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
          className="w-full min-h-[48px] rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#142646] text-[#B91C1C] dark:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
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
            ? 'Profil Organisasi Sponsor'
            : modalKey === 'TIM'
            ? 'Manajemen Tim & Akses'
            : modalKey === 'KEAMANAN'
            ? 'Keamanan Akun & 2FA'
            : 'Tentang Aplikasi Sponsorship & CSR'
        }
      >
        {modalKey === 'PROFIL' && (
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="font-bold">Email Resmi</label>
              <input
                value={orgEmail}
                onChange={(e) => setOrgEmail(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold">No. Kontak</label>
              <input
                value={orgPhone}
                onChange={(e) => setOrgPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                updateSponsorOrgProfile({ email: orgEmail, phone: orgPhone });
                setModalKey(null);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold"
            >
              Simpan Perubahan
            </button>
          </div>
        )}
        {modalKey === 'TIM' && (
          <div className="space-y-2 text-xs">
            {sponsorOrg.teamMembers.map((tm) => (
              <div key={tm.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
                <div>
                  <p className="font-bold">{tm.name}</p>
                  <p className="text-[#5B6474] dark:text-slate-400">{tm.email}</p>
                </div>
                <span className="font-bold text-[#15803D]">{tm.role}</span>
              </div>
            ))}
          </div>
        )}
        {modalKey === 'KEAMANAN' && (
          <p className="text-xs leading-relaxed">
            Autentikasi dua faktor (MFA) aktif untuk seluruh perubahan alokasi dana terikat dan penandatanganan dokumen PKS.
          </p>
        )}
        {modalKey === 'TENTANG' && (
          <p className="text-xs leading-relaxed">
            Portal Sponsorship &amp; CSR Sejuta Masjid, Sejuta WiFi mendukung transparansi penuh antara mitra sponsor, pengelola program, dan masjid penerima manfaat.
          </p>
        )}
      </ModalCard>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Portal Sponsorship & CSR?"
        description="Anda akan diarahkan ke halaman masuk portal sponsor."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/sponsor/login'));
          setLogoutOpen(false);
        }}
      />
    </SponsorShell>
  );
}
