'use client';

import { useApp } from '@/lib/store/AppContext';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SponsorLoginPage() {
  const router = useRouter();
  const { loginSponsor } = useApp();
  const [identifier, setIdentifier] = useState('csr@nusantarapeduli.co.id');
  const [password, setPassword] = useState('••••••••');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginSponsor(identifier);
    router.push('/sponsor/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F5F7FA] dark:bg-[#0A1628]">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 sm:p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/logo-icon.png"
            alt="Logo Sejuta Masjid Sejuta WiFi"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto rounded-2xl object-contain bg-white p-1.5 shadow-sm"
          />
          <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">
            Masuk ke Sponsorship &amp; CSR
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Kelola program dukungan, sponsor, dan CSR untuk masjid di Indonesia.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#102F60] dark:text-slate-200">
              Email atau No. WhatsApp
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="csr@perusahaan.co.id"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#102F60] dark:text-slate-200">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-11 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm text-[#172033] dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                aria-label="Tampilkan kata sandi"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#5B6474]"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 font-medium text-[#5B6474] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-[#15803D]"
              />
              Ingat saya
            </label>
            <Link href="/support/help" className="font-semibold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
              Lupa kata sandi?
            </Link>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm transition"
          >
            Masuk
          </button>
        </form>

        <div className="space-y-3">
          <div className="flex items-center gap-3 text-xs text-[#5B6474]">
            <div className="flex-1 h-px bg-[#E2E8F0] dark:bg-[#1E3A5F]" />
            <span>atau</span>
            <div className="flex-1 h-px bg-[#E2E8F0] dark:bg-[#1E3A5F]" />
          </div>

          <button
            type="button"
            onClick={() => {
              loginSponsor('platform-sso@nusantarapeduli.co.id');
              router.push('/sponsor/dashboard');
            }}
            className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-[#0F1F3A]"
          >
            Masuk dengan Akun Platform
          </button>

          <Link
            href="/sponsor/register"
            className="w-full min-h-[44px] rounded-xl border border-[#1769C2] text-[#1769C2] dark:text-[#56B8E8] dark:border-[#56B8E8] text-xs font-bold flex items-center justify-center hover:bg-sky-50 dark:hover:bg-sky-950/30"
          >
            Daftar sebagai Sponsor/CSR
          </Link>
        </div>
      </div>
    </div>
  );
}
