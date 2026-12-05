'use client';

import { useApp } from '@/lib/store/AppContext';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SupportLoginPage() {
  const router = useRouter();
  const { loginSupportPortal, showToast } = useApp();
  const [identifier, setIdentifier] = useState('dkm@masjidalikhlas.or.id');
  const [password, setPassword] = useState('********');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginSupportPortal(identifier.trim() || 'Ahmad Fauzi');
    router.push('/support/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          <img
            src="/logo-icon.png"
            alt="Sejuta Masjid Sejuta WiFi"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto object-contain"
          />
          <div>
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">
              Masuk ke Notification &amp; Support
            </h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-1">
              Kelola notifikasi, dukungan, dan permintaan bantuan Anda.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email atau No. WhatsApp"
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              required
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kata Sandi"
              className="w-full min-h-[46px] pl-10 pr-11 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              required
            />
            <button
              type="button"
              onClick={() => setShowPass((p) => !p)}
              aria-label="Tampilkan sandi"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5B6474]"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-[#5B6474] dark:text-slate-300">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-[#15803D]"
              />
              Ingat saya
            </label>
            <button
              type="button"
              onClick={() => showToast('Tautan pemulihan kata sandi dikirim ke email terdaftar.')}
              className="font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              Lupa kata sandi?
            </button>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm"
          >
            Masuk
          </button>
        </form>

        <div className="relative flex items-center justify-center text-xs text-[#5B6474]">
          <span className="px-3 bg-white dark:bg-[#142646] z-10">atau</span>
          <div className="absolute inset-x-0 h-px bg-[#E2E8F0] dark:bg-[#1E3A5F]" />
        </div>

        <button
          type="button"
          onClick={() => {
            loginSupportPortal('Ahmad Fauzi');
            router.push('/support/dashboard');
          }}
          className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Masuk dengan Akun Platform
        </button>

        <p className="text-center text-xs text-[#5B6474] dark:text-slate-300">
          Belum punya akun?{' '}
          <Link href="/mosque/register" className="font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
            Daftar
          </Link>
        </p>
      </div>
    </div>
  );
}
