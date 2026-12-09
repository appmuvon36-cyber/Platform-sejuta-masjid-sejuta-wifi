'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { Bell, Globe, Info, LogOut, Moon, Sun, User, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function MosqueSettingsPage() {
  const router = useRouter();
  const { theme, setTheme, showToast } = useApp();
  const { logout } = useAuth();
  const [notifPref, setNotifPref] = useState(true);
  const [language, setLanguage] = useState<'Indonesia' | 'English'>('Indonesia');
  const [langModal, setLangModal] = useState(false);
  const [aboutModal, setAboutModal] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  return (
    <MosqueShell title="Pengaturan" showBack>
      <div className="max-w-2xl space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] shadow-xs">
          <Link
            href="/mosque/profile"
            className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#0F1F3A] rounded-t-2xl"
          >
            <div className="flex items-center gap-3 min-w-0">
              <User className="w-5 h-5 text-[#1769C2] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">Akun &amp; Profil Masjid</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                  Ubah data profil dan informasi DKM
                </p>
              </div>
            </div>
            <span className="shrink-0">→</span>
          </Link>

          <label className="p-4 flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-5 h-5 text-[#15803D] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">Preferensi Notifikasi</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                  Terima pembaruan kampanye &amp; instalasi
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={notifPref}
              onChange={(e) => {
                setNotifPref(e.target.checked);
                showToast('Preferensi notifikasi pengurus disimpan.');
              }}
              className="w-5 h-5 accent-[#15803D] shrink-0"
            />
          </label>

          <button
            type="button"
            onClick={() => setLangModal(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-[#0F1F3A]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Globe className="w-5 h-5 text-[#1769C2] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">Bahasa</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">Bahasa {language}</p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#15803D] shrink-0">
              {language === 'Indonesia' ? 'id-ID' : 'en-US'} →
            </span>
          </button>

          <div className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5 text-amber-400 shrink-0" />
              ) : (
                <Sun className="w-5 h-5 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">Tema Tampilan</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">
                  {theme === 'dark' ? 'Gelap' : 'Terang'}
                </p>
              </div>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  theme === 'light' ? 'bg-[#102F60] text-white border-[#102F60]' : 'border-[#E2E8F0]'
                }`}
              >
                Terang
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  theme === 'dark' ? 'bg-[#15803D] text-white border-[#15803D]' : 'border-[#1E3A5F]'
                }`}
              >
                Gelap
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAboutModal(true)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-[#0F1F3A] rounded-b-2xl"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Info className="w-5 h-5 text-[#5B6474] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">Tentang Aplikasi</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">Sejuta Masjid, Sejuta WiFi • Versi 1.0</p>
              </div>
            </div>
            <span className="shrink-0">→</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="w-full min-h-[44px] rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-[#142646] text-sm font-bold text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Keluar dari Mosque Management
        </button>
      </div>

      {/* Modal: Bahasa */}
      {langModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Pilih Bahasa Portal</h2>
              <button
                type="button"
                onClick={() => setLangModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(['Indonesia', 'English'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  setLanguage(lang);
                  setLangModal(false);
                  showToast(`Bahasa portal diatur ke ${lang}.`);
                }}
                className={`w-full min-h-[44px] px-4 rounded-xl border text-left text-sm font-bold flex items-center justify-between ${
                  language === lang
                    ? 'bg-[#102F60] text-white border-[#102F60]'
                    : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
                }`}
              >
                <span>{lang === 'Indonesia' ? 'Bahasa Indonesia (id-ID)' : 'English (en-US)'}</span>
                {language === lang && <span className="text-xs">Aktif</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Tentang Aplikasi */}
      {aboutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">
                Mosque Management — Versi 1.0.0
              </h2>
              <button
                type="button"
                onClick={() => setAboutModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Aplikasi Pengelolaan Masjid resmi untuk program <strong>Sejuta Masjid, Sejuta WiFi</strong>. Mendukung instalasi aplikasi di perangkat mobile, perlindungan privasi data pribadi warga, penandaan titik lokasi pada peta OpenStreetMap, serta koordinasi Google Workspace.
            </p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLogout}
        title="Keluar dari Mosque Management?"
        description="Sesi pengelolaan masjid Anda akan ditutup dan Anda dapat masuk kembali kapan saja menggunakan akun pengurus DKM."
        confirmLabel="Ya, Keluar"
        destructive
        onConfirm={() => {
          void logout().finally(() => router.push('/mosque/login'));
          setConfirmLogout(false);
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </MosqueShell>
  );
}
