'use client';

import { useApp } from '@/lib/store/AppContext';
import { Eye, EyeOff, Lock, Mail, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function MosqueLoginPage() {
  const router = useRouter();
  const { loginMosque, showToast } = useApp();
  const [identifier, setIdentifier] = useState('dkm@masjidalikhlas-bogor.or.id');
  const [password, setPassword] = useState('dkm-aman-2026');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetContact, setResetContact] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) return;
    loginMosque(identifier);
    router.push('/mosque/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#0A1628] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 sm:p-8 space-y-5 shadow-md">
        <div className="text-center space-y-2">
          <img
            src="/logo-icon.png"
            alt="Logo"
            referrerPolicy="no-referrer"
            className="w-14 h-14 mx-auto object-contain"
          />
          <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">
            Masuk ke Mosque Management
          </h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Kelola data masjid, kampanye target 25 rumah tangga, dan status layanan WiFi Anda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1">
              Email atau No. WhatsApp Pengurus
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                aria-label="Lihat kata sandi"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#5B6474]"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 accent-[#15803D]"
              />
              <span>Ingat saya</span>
            </label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="font-bold text-[#1769C2] hover:underline"
            >
              Lupa kata sandi?
            </button>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
          >
            Masuk
          </button>
        </form>

        <div className="text-center text-xs text-[#5B6474] dark:text-slate-400">atau</div>

        <div className="space-y-2">
          <Link
            href="/mosque/register"
            className="w-full min-h-[44px] rounded-xl border border-[#15803D] text-[#15803D] dark:text-emerald-400 text-xs font-bold flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
          >
            Daftar Pengurus Masjid Baru
          </Link>
          <Link
            href="/"
            className="w-full min-h-[44px] rounded-xl text-xs font-bold text-[#1769C2] flex items-center justify-center hover:underline"
          >
            Kembali ke Portal Publik
          </Link>
        </div>
      </div>

      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Reset Kata Sandi DKM</h2>
              <button type="button" onClick={() => setForgotOpen(false)} className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={resetContact}
              onChange={(e) => setResetContact(e.target.value)}
              placeholder="Masukkan email atau No. WhatsApp terdaftar"
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                setForgotOpen(false);
                showToast('Tautan pemulihan sandi telah dikirim.');
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold"
            >
              Kirim Tautan Pemulihan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
