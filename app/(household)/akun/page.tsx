'use client';

import { GoogleWorkspacePanel } from '@/components/integrations/GoogleWorkspacePanel';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@/packages/ui/ConfirmDialog';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import { Bell, Building2, Edit3, FileCheck2, Heart, LogOut, Settings, User, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function AkunSayaPage() {
  const router = useRouter();
  const { householdUser, interests, mosques, favoriteMosqueIds, updateHouseholdProfile, showToast } =
    useApp();
  const favMosques = mosques.filter((m) => favoriteMosqueIds.includes(m.id));
  const myInterest = interests[0];

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [nameInput, setNameInput] = useState(householdUser.name);
  const [emailInput, setEmailInput] = useState(householdUser.email);
  const [phoneInput, setPhoneInput] = useState(householdUser.phone);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    updateHouseholdProfile({
      name: nameInput.trim(),
      email: emailInput.trim() || householdUser.email,
      phone: phoneInput.trim() || householdUser.phone,
    });
    setEditProfileOpen(false);
  };

  return (
    <PublicShell title="Akun Saya" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Profile Card */}
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <User className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#102F60] dark:text-white truncate">
                {householdUser.name}
              </h1>
              <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{householdUser.email}</p>
              <p className="text-xs text-[#15803D] dark:text-emerald-400 font-semibold mt-0.5 truncate">
                Pemohon Minat • {householdUser.phone}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNameInput(householdUser.name);
                setEmailInput(householdUser.email);
                setPhoneInput(householdUser.phone);
                setEditProfileOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Edit3 className="w-4 h-4" />
              Edit Profil
            </button>

            <Link
              href="/mosque/login"
              className="min-h-[44px] px-4 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <Building2 className="w-4 h-4 shrink-0" />
              Portal Masjid
            </Link>
          </div>
        </section>

        {/* Quick Menu matching Screen 21 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/tracking"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#1769C2]"
          >
            <FileCheck2 className="w-5 h-5 text-[#15803D] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#102F60] dark:text-white">Pendaftaran Minat Saya</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">{interests.length} catatan tersimpan</p>
            </div>
          </Link>
          <Link
            href="/notifikasi"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#1769C2]"
          >
            <Bell className="w-5 h-5 text-[#1769C2] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#102F60] dark:text-white">Notifikasi</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">Lihat pembaruan status</p>
            </div>
          </Link>
          <Link
            href="/pengaturan"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#1769C2]"
          >
            <Settings className="w-5 h-5 text-[#102F60] dark:text-[#56B8E8] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#102F60] dark:text-white">Pengaturan &amp; Privasi</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">Tema, bahasa, notifikasi &amp; privasi</p>
            </div>
          </Link>
        </div>

        {/* Recent Interest */}
        {myInterest && (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Minat Aktif Terakhir</h2>
              <Link href={`/tracking?code=${myInterest.trackingCode}`} className="text-xs font-bold text-[#1769C2] hover:underline">
                Kelola &amp; Penawaran ISP →
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-mono font-bold text-[#1769C2]">{myInterest.trackingCode}</p>
                <p className="font-semibold text-[#172033] dark:text-white mt-0.5 break-words">{myInterest.address}</p>
              </div>
              <InterestStatusBadge status={myInterest.status} />
            </div>
          </section>
        )}

        {/* Favorites */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#15803D]" />
            <h2 className="text-sm font-bold text-[#102F60] dark:text-white">
              Masjid Favorit ({favMosques.length})
            </h2>
          </div>
          {favMosques.length === 0 ? (
            <p className="text-xs text-[#5B6474] dark:text-slate-400">Belum ada masjid yang disimpan.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {favMosques.map((m) => (
                <Link
                  key={m.id}
                  href={`/masjid/${m.slug}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#1769C2] min-w-0"
                >
                  <img
                    src={m.imageUrl}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#102F60] dark:text-white truncate">{m.name}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">{m.city}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Google Workspace Integration */}
        <GoogleWorkspacePanel
          contextTitle="Hubungkan Google Workspace (Gmail & Calendar)"
          defaultMosqueName="Kampanye Masjid Sekitar"
        />

        {/* Keluar Button matching Screen 21 */}
        <button
          type="button"
          onClick={() => setConfirmLogoutOpen(true)}
          className="w-full min-h-[44px] rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-[#142646] text-sm font-bold text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Keluar dari Sesi Akun
        </button>
      </div>

      {/* Modal Card: Edit Profil Saya */}
      {editProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Edit Profil Saya</h2>
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                aria-label="Tutup dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Email</label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">No. WhatsApp</label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Simpan Profil
            </button>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmLogoutOpen}
        title="Keluar dari Akun?"
        description="Anda dapat mengakses kembali portal publik dan melacak status pendaftaran kapan saja menggunakan kode tracking."
        confirmLabel="Ya, Keluar"
        destructive
        onConfirm={() => {
          setConfirmLogoutOpen(false);
          showToast('Sesi akun ditutup. Anda kembali ke beranda publik.');
          router.push('/');
        }}
        onCancel={() => setConfirmLogoutOpen(false)}
      />
    </PublicShell>
  );
}
