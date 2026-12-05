'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import type { IspTeamMember } from '@sejuta/schemas';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { IspVerificationBadge } from '@sejuta/ui/StatusBadge';
import {
  Bell,
  Building2,
  ChevronRight,
  Globe,
  LogOut,
  Map,
  Palette,
  Plus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function IspAccountPage() {
  const router = useRouter();
  const {
    theme,
    toggleTheme,
    ispPartners,
    ispSession,
    addIspTeamMember,
    toggleIspTeamActive,
    showToast,
  } = useApp();
  const { logout } = useAuth();

  const activeIsp = ispPartners.find((p) => p.id === ispSession.ispId) || ispPartners[0];

  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<IspTeamMember['role']>('Teknisi Lapangan');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [language, setLanguage] = useState('Indonesia');

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || !memberEmail.trim()) return;
    addIspTeamMember(activeIsp.id, {
      name: memberName.trim(),
      role: memberRole,
      phone: memberPhone.trim() || '+62 812-0000-0000',
      email: memberEmail.trim(),
      active: true,
    });
    setMemberName('');
    setMemberPhone('');
    setMemberEmail('');
  };

  return (
    <IspShell title="Akun & Pengaturan" showBack backHref="/partner/dashboard">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Partner Verification Card (Screen 16) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="font-extrabold text-base text-[#102F60] dark:text-white truncate">
              {activeIsp.companyName}
            </h1>
            <IspVerificationBadge status={activeIsp.verificationStatus} />
          </div>
        </section>

        {/* Menu Rows (Screen 16) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] overflow-hidden shadow-xs">
          <Link
            href="/partner/profile"
            className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Building2 className="w-5 h-5 text-[#15803D]" />
              Profil Perusahaan &amp; Dokumen
            </span>
            <ChevronRight className="w-4 h-4 text-[#5B6474]" />
          </Link>

          <Link
            href="/partner/coverage"
            className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Map className="w-5 h-5 text-[#1769C2]" />
              Cakupan Layanan
            </span>
            <ChevronRight className="w-4 h-4 text-[#5B6474]" />
          </Link>

          <button
            type="button"
            onClick={() => setTeamModalOpen(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Users className="w-5 h-5 text-[#15803D]" />
              Tim &amp; Akses ({activeIsp.teamMembers.length})
            </span>
            <ChevronRight className="w-4 h-4 text-[#5B6474]" />
          </button>

          <button
            type="button"
            onClick={() => setNotifModalOpen(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Bell className="w-5 h-5 text-[#1769C2]" />
              Pengaturan Notifikasi
            </span>
            <ChevronRight className="w-4 h-4 text-[#5B6474]" />
          </button>

          <button
            type="button"
            onClick={() => setLangModalOpen(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Globe className="w-5 h-5 text-[#15803D]" />
              Bahasa
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6474] dark:text-slate-300">
              {language}
              <ChevronRight className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="inline-flex items-center gap-3 font-bold text-sm text-[#102F60] dark:text-white">
              <Palette className="w-5 h-5 text-[#B45309]" />
              Tema
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6474] dark:text-slate-300">
              {theme === 'dark' ? 'Gelap' : 'Terang'}
              <ChevronRight className="w-4 h-4" />
            </span>
          </button>
        </section>

        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="w-full min-h-[48px] rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#142646] text-[#B91C1C] dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      {/* Modal Manajemen Tim & Akses */}
      {teamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Tim &amp; Akses ISP</h2>
              <button type="button" onClick={() => setTeamModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {activeIsp.teamMembers.map((member) => (
                <div
                  key={member.id}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#102F60] dark:text-white">{member.name}</p>
                    <p className="text-[#5B6474] dark:text-slate-400">
                      {member.role} • {member.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleIspTeamActive(activeIsp.id, member.id)}
                    className={`px-2.5 py-1 rounded-md font-bold ${
                      member.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {member.active ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddMember} className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
              <p className="text-xs font-bold text-[#102F60] dark:text-white">Tambah Operator / Teknisi</p>
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Nama Lengkap"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              />
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as IspTeamMember['role'])}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              >
                <option value="Teknisi Lapangan">Teknisi Lapangan</option>
                <option value="ISP Operator">ISP Operator</option>
                <option value="ISP Admin">ISP Admin</option>
              </select>
              <input
                type="email"
                required
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="Email perusahaan"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Tambah Anggota Tim
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Notifikasi */}
      {notifModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Notifikasi ISP</h2>
              <button type="button" onClick={() => setNotifModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Peringatan penugasan kampanye baru, batas waktu survei, dan persetujuan dokumen aktif untuk email perusahaan &amp; WhatsApp PIC.
            </p>
            <button
              type="button"
              onClick={() => {
                showToast('Pengaturan notifikasi ISP disimpan.');
                setNotifModalOpen(false);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold"
            >
              Tutup &amp; Simpan
            </button>
          </div>
        </div>
      )}

      {/* Modal Bahasa */}
      {langModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Pilih Bahasa</h2>
              <button type="button" onClick={() => setLangModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {['Indonesia', 'English'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setLanguage(opt);
                  showToast(`Bahasa portal ISP diatur ke ${opt}.`);
                  setLangModalOpen(false);
                }}
                className={`w-full min-h-[44px] px-4 rounded-xl text-left text-sm font-bold border ${
                  language === opt
                    ? 'bg-[#ECFDF5] border-[#15803D] text-[#15803D]'
                    : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari ISP Partner?"
        description="Sesi operator mitra ISP akan diakhiri."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/partner/login'));
          setLogoutOpen(false);
        }}
      />
    </IspShell>
  );
}
