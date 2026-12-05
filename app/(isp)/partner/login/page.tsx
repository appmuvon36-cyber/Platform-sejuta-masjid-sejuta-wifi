'use client';

import { useApp } from '@/lib/store/AppContext';
import { Eye, EyeOff, Globe, Lock, Mail, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function IspLoginPage() {
  const router = useRouter();
  const { loginIspPartner, showToast } = useApp();
  const [identifier, setIdentifier] = useState('cs@nusantarainet.co.id');
  const [password, setPassword] = useState('********');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return;
    loginIspPartner(identifier.trim());
    router.push('/partner/dashboard');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    showToast('Instruksi pengaturan ulang kata sandi telah dikirim ke email perusahaan ISP.');
    setResetEmail('');
    setForgotModalOpen(false);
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
            <span className="block">ISP Partner</span>
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 max-w-xs mx-auto leading-relaxed">
            Kelola layanan, penugasan, dan aktivitas instalasi program Sejuta Masjid, Sejuta WiFi.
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
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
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
                className="w-full min-h-[46px] pl-10 pr-11 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Tampilkan kata sandi"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5B6474]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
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

        <Link
          href="/partner/register"
          className="w-full min-h-[46px] rounded-xl border border-[#102F60] dark:border-[#56B8E8] text-sm font-bold text-[#102F60] dark:text-[#56B8E8] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition"
        >
          Daftar sebagai Mitra ISP
        </Link>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#5B6474] dark:text-slate-400 hover:underline"
          >
            <Globe className="w-3.5 h-3.5" />
            Kembali ke Portal Publik
          </Link>
        </div>
      </div>

      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Pemulihan Akun ISP</h2>
              <button type="button" onClick={() => setForgotModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="email@perusahaanisp.co.id"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-sm font-bold"
              >
                Kirim Tautan Pemulihan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
