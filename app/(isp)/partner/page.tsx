'use client';

import { ArrowRight, CheckCircle2, Globe, Radio, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';

export default function IspSplashPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#102F60] via-[#13426B] to-[#15803D] text-white flex flex-col items-center justify-between p-6 relative overflow-hidden">
      <div className="w-full max-w-md flex items-center justify-between text-xs text-white/80">
        <span className="font-semibold">Portal Mitra Telekomunikasi</span>
        <Link href="/" className="inline-flex items-center gap-1 hover:text-white font-semibold">
          <Globe className="w-3.5 h-3.5" />
          Portal Publik
        </Link>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md flex flex-col items-center text-center space-y-6 my-auto py-8"
      >
        <div className="w-24 h-24 rounded-3xl bg-white/95 p-3 shadow-2xl flex items-center justify-center">
          <img
            src="/logo-icon.png"
            alt="Sejuta Masjid Sejuta WiFi"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight">
            Sejuta Masjid
            <span className="block text-[#56B8E8]">Sejuta WiFi</span>
          </h1>
          <p className="text-base font-bold text-emerald-200">ISP Partner</p>
          <p className="text-xs text-white/80 max-w-xs mx-auto leading-relaxed">
            Kelola penugasan kampanye, validasi kelayakan jaringan FTTH/FWA, progres instalasi, serta laporan SLA &amp; komisi.
          </p>
        </div>

        <div className="w-full rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm p-4 space-y-3 text-left">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Radio className="w-4 h-4 text-[#56B8E8]" />
              Kesiapan Portal Mitra ISP
            </span>
            <span className="font-bold text-emerald-300 tabular-nums">100%</span>
          </div>
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <motion.div
              initial={{ width: '30%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-[#56B8E8] to-emerald-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-white/85 pt-1">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              Penugasan Terkontrol
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#56B8E8] shrink-0" />
              Audit Bukti Instalasi
            </span>
          </div>
        </div>

        <div className="w-full space-y-2.5 pt-2">
          <Link
            href="/partner/login"
            className="w-full min-h-[48px] rounded-xl bg-white text-[#102F60] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg hover:bg-slate-100 transition"
          >
            Masuk ke ISP Partner
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/partner/register"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] border border-emerald-400/30 text-white font-bold text-xs flex items-center justify-center hover:bg-emerald-700 transition"
          >
            Daftar sebagai Mitra ISP Baru
          </Link>
        </div>
      </motion.div>

      <p className="text-[11px] text-white/75 text-center">
        Dari Umat, Untuk Umat • Kemitraan Jaringan Terverifikasi
      </p>
    </div>
  );
}
