'use client';

import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Eye, EyeOff, Fingerprint, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function AdminLoginPage() {
  const router = useRouter();
  const { loginSuperAdmin, showToast } = useApp();
  const [identifier, setIdentifier] = useState('superadmin@sejutamasjid.id');
  const [password, setPassword] = useState('********');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [mfaOpen, setMfaOpen] = useState(false);
  const [otpCode, setOtpCode] = useState('682914');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginSuperAdmin(identifier.trim() || 'Super Admin', 'Kredensial + Step-Up');
    router.push('/admin/dashboard');
  };

  const handleBiometric = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.trim().length < 4) {
      showToast('Masukkan kode verifikasi MFA 6 digit.');
      return;
    }
    loginSuperAdmin(identifier.trim() || 'Super Admin', 'Biometrik + MFA Token');
    setMfaOpen(false);
    router.push('/admin/dashboard');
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
              Masuk ke Control Plane
            </h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-1">
              Akses pusat kendali seluruh platform Sejuta Masjid, Sejuta WiFi.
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
              onClick={() => showToast('Permintaan reset kredensial Super Admin wajib melalui verifikasi Security Officer.')}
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
          onClick={() => setMfaOpen(true)}
          className="w-full min-h-[48px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Fingerprint className="w-5 h-5 text-[#1769C2]" />
          Masuk dengan Biometrik
        </button>
      </div>

      <ModalCard
        open={mfaOpen}
        onClose={() => setMfaOpen(false)}
        title="Verifikasi Biometrik & Step-Up MFA"
        subtitle="Wajib untuk akses Super Admin Control Plane"
      >
        <form onSubmit={handleBiometric} className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" />
            <p className="leading-relaxed">
              Perangkat terotentikasi Passkey/Biometrik. Konfirmasi kode Authenticator 6 digit untuk membuka sesi hak akses penuh.
            </p>
          </div>
          <div>
            <label className="block font-bold mb-1">Kode Authenticator (OTP)</label>
            <input
              type="text"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] font-mono tracking-widest text-center text-sm"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Verifikasi &amp; Buka Control Plane
          </button>
        </form>
      </ModalCard>
    </div>
  );
}
