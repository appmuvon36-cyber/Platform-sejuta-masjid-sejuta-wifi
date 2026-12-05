'use client';

import { useApp } from '@/lib/store/AppContext';
import { CheckCircle2, Eye, EyeOff, Globe, Lock, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function CampaignLoginPage() {
  const router = useRouter();
  const { loginCampaignAdmin, showToast } = useApp();
  const [identifier, setIdentifier] = useState('koordinator.bogor@sejutamasjidwifi.id');
  const [password, setPassword] = useState('********');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetContact, setResetContact] = useState('');
  const [platformModalOpen, setPlatformModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [reqName, setReqName] = useState('');
  const [reqRegion, setReqRegion] = useState('Kota Bogor');
  const [reqContact, setReqContact] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return;
    loginCampaignAdmin(identifier.trim());
    router.push('/campaign/dashboard');
  };

  const handlePlatformSignIn = (email: string, roleLabel: string) => {
    loginCampaignAdmin(email, roleLabel);
    setPlatformModalOpen(false);
    router.push('/campaign/dashboard');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetContact.trim()) return;
    showToast('Tautan pengaturan ulang kata sandi telah dikirim ke kontak terdaftar.');
    setResetContact('');
    setForgotModalOpen(false);
  };

  const handleAccessRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reqContact.trim()) return;
    showToast(`Permohonan akses Koordinator ${reqRegion} atas nama ${reqName} telah dikirim ke Super Admin.`);
    setReqName('');
    setReqContact('');
    setRegisterModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <img
              src="/logo-icon.png"
              alt="Logo Sejuta Masjid Sejuta WiFi"
              referrerPolicy="no-referrer"
              className="w-16 h-16 object-contain"
            />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white leading-tight">
            Masuk ke
            <span className="block">Campaign Management</span>
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 max-w-xs mx-auto leading-relaxed">
            Kelola kampanye program WiFi untuk masjid di wilayah Anda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
              Email atau No. WhatsApp
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Email atau No. WhatsApp"
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#172033] dark:text-slate-200 block">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata Sandi"
                className="w-full min-h-[46px] pl-10 pr-11 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm text-[#172033] dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Tampilkan atau sembunyikan kata sandi"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5B6474] hover:text-[#102F60] dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#172033] dark:text-slate-200 font-medium">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 accent-[#15803D] rounded"
              />
              Ingat saya
            </label>
            <button
              type="button"
              onClick={() => setForgotModalOpen(true)}
              className="font-semibold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              Lupa kata sandi?
            </button>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm transition"
          >
            Masuk
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <span className="absolute inset-x-0 h-px bg-[#E2E8F0] dark:bg-[#1E3A5F]" />
          <span className="relative bg-white dark:bg-[#142646] px-3 text-xs text-[#5B6474] dark:text-slate-400">
            atau
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPlatformModalOpen(true)}
          className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition"
        >
          Masuk dengan Akun Platform
        </button>

        <div className="text-center space-y-2 text-xs">
          <p className="text-[#5B6474] dark:text-slate-300">
            Belum punya akun?{' '}
            <button
              type="button"
              onClick={() => setRegisterModalOpen(true)}
              className="font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              Daftar
            </button>
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[#5B6474] dark:text-slate-400 hover:underline"
          >
            <Globe className="w-3.5 h-3.5" />
            Kembali ke Portal Publik
          </Link>
        </div>
      </div>

      {/* Modal Lupa Kata Sandi */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Reset Kata Sandi</h2>
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Masukkan email atau nomor WhatsApp admin kampanye Anda untuk menerima tautan verifikasi.
              </p>
              <input
                type="text"
                required
                value={resetContact}
                onChange={(e) => setResetContact(e.target.value)}
                placeholder="email@sejutamasjidwifi.id atau 0812..."
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
              >
                Kirim Tautan Pemulihan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Akun Platform */}
      {platformModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Pilih Akun Platform</h2>
              <button
                type="button"
                onClick={() => setPlatformModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {[
                {
                  name: 'Admin Kampanye Kota Bogor',
                  email: 'koordinator.bogor@sejutamasjidwifi.id',
                  role: 'Koordinator Wilayah Kota Bogor',
                },
                {
                  name: 'Tim Program Pusat',
                  email: 'program.pusat@sejutamasjidwifi.id',
                  role: 'Campaign Approver Nasional',
                },
              ].map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => handlePlatformSignIn(acc.email, acc.role)}
                  className="w-full text-left p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{acc.name}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{acc.role}</p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Daftar / Ajukan Akses Koordinator */}
      {registerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white inline-flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#15803D]" />
                Ajukan Akses Koordinator Kampanye
              </h2>
              <button
                type="button"
                onClick={() => setRegisterModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAccessRequest} className="space-y-3">
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Sesuai kebijakan akses berjenjang, akun koordinator wilayah diverifikasi oleh Admin Platform.
              </p>
              <input
                type="text"
                required
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder="Nama Lengkap Calon Koordinator"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <input
                type="text"
                required
                value={reqRegion}
                onChange={(e) => setReqRegion(e.target.value)}
                placeholder="Wilayah Tugas (mis. Kota Bogor)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <input
                type="text"
                required
                value={reqContact}
                onChange={(e) => setReqContact(e.target.value)}
                placeholder="Email atau No. WhatsApp"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                Kirim Permohonan Akses
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
