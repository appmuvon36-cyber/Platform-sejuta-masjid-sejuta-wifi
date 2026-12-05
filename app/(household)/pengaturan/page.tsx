'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@/packages/ui/ConfirmDialog';
import { Globe, Moon, Shield, Sun, Trash2, X } from 'lucide-react';
import { useState } from 'react';

export default function PengaturanPage() {
  const { theme, setTheme, showToast } = useApp();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [language, setLanguage] = useState<'Indonesia' | 'English'>('Indonesia');
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [modalDoc, setModalDoc] = useState<'privacy' | 'terms' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <PublicShell title="Pengaturan" showBack backHref="/akun">
      <div className="max-w-2xl mx-auto space-y-5">
        <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Pengaturan &amp; Privasi</h1>

        {/* Tampilan & Bahasa (Light / Dark Mode + Bahasa — Screen 22 & 24) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
            Tampilan &amp; Bahasa
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`min-h-[48px] rounded-xl border p-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold ${
                theme === 'light'
                  ? 'bg-[#102F60] text-white border-[#102F60]'
                  : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" />
              Terang
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`min-h-[48px] rounded-xl border p-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold ${
                theme === 'dark'
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" />
              Gelap
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLangModalOpen(true)}
            className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] flex items-center justify-between text-sm font-semibold border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-3"
          >
            <span className="inline-flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#1769C2]" />
              Bahasa Aplikasi
            </span>
            <span className="text-xs font-bold text-[#15803D] dark:text-emerald-400">{language} →</span>
          </button>
        </section>

        {/* Notifikasi */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
            Preferensi Notifikasi
          </h2>
          <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
            <span className="text-sm font-semibold">Notifikasi Push PWA</span>
            <input
              type="checkbox"
              checked={pushEnabled}
              onChange={(e) => {
                setPushEnabled(e.target.checked);
                showToast('Preferensi notifikasi push diperbarui.');
              }}
              className="w-5 h-5 accent-[#15803D] shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-3 py-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] cursor-pointer">
            <span className="text-sm font-semibold">Email Pembaruan Kampanye</span>
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => {
                setEmailEnabled(e.target.checked);
                showToast('Preferensi notifikasi email diperbarui.');
              }}
              className="w-5 h-5 accent-[#15803D] shrink-0"
            />
          </label>
        </section>

        {/* Privasi & Data */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-2 shadow-xs">
          <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
            Privasi &amp; Perlindungan Data
          </h2>
          <button
            type="button"
            onClick={() => setModalDoc('privacy')}
            className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] flex items-center justify-between gap-2 text-sm font-semibold text-left"
          >
            <span className="inline-flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#1769C2] shrink-0" />
              Kebijakan Privasi Program
            </span>
            <span className="shrink-0">→</span>
          </button>
          <button
            type="button"
            onClick={() => setModalDoc('terms')}
            className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] flex items-center justify-between gap-2 text-sm font-semibold text-left"
          >
            <span>Syarat &amp; Ketentuan Program</span>
            <span className="shrink-0">→</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="w-full min-h-[44px] px-3 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-between gap-2 text-sm font-bold text-[#B91C1C] dark:text-red-300 text-left"
          >
            <span className="inline-flex items-center gap-2">
              <Trash2 className="w-4 h-4 shrink-0" />
              Ajukan Penghapusan Data &amp; Akun
            </span>
            <span className="shrink-0">→</span>
          </button>
        </section>
      </div>

      {/* Modal Card: Pilih Bahasa */}
      {langModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">Pilih Bahasa</h3>
              <button
                type="button"
                onClick={() => setLangModalOpen(false)}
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
                  setLangModalOpen(false);
                  showToast(`Bahasa diatur ke ${lang === 'Indonesia' ? 'Bahasa Indonesia (Utama)' : 'English (Preview)'}.`);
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

      {modalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">
                {modalDoc === 'privacy' ? 'Kebijakan Privasi Program' : 'Syarat & Ketentuan'}
              </h3>
              <button
                type="button"
                onClick={() => setModalDoc(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
              {modalDoc === 'privacy'
                ? 'Data pribadi pemohon rumah tangga diproses secara minimal untuk verifikasi kampanye masjid dan penyaluran penawaran resmi oleh ISP mitra yang ditunjuk platform. Data tidak dijual dan tidak dibuka kepada pengurus masjid ataupun publik.'
                : 'Platform web ini hanya mencatat formulir minat tanpa transaksi pembayaran. Warga yang mendaftar bersedia dihubungi tim Super Admin untuk proses pemasangan internet rumah berbayar sesuai paket pilihan di luar platform guna mendukung masjid menerima Free WiFi.'}
            </p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Ajukan Penghapusan Data & Akun"
        description="Permohonan penghapusan data pribadi Anda akan diproses sesuai ketentuan UU Pelindungan Data Pribadi dan catatan audit kepatuhan."
        confirmLabel="Kirim Permintaan Hapus"
        destructive
        onConfirm={() => {
          setConfirmDelete(false);
          showToast('Permintaan penghapusan data dicatat untuk diproses.');
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </PublicShell>
  );
}
