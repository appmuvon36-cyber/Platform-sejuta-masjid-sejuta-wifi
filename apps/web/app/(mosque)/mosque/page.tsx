'use client';

import { ArrowRight, Building2 } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function MosqueSplashPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.push('/mosque/login');
    }, 2800);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-[#102F60] via-[#0F4C5C] to-[#15803D] text-white p-6 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45 }}
        className="max-w-sm w-full space-y-6"
      >
        <div className="w-24 h-24 rounded-3xl bg-white p-3 mx-auto shadow-2xl">
          <img
            src="/logo-icon.png"
            alt="Sejuta Masjid Sejuta WiFi"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold tracking-tight">
            Sejuta Masjid <span className="text-[#56B8E8]">Sejuta WiFi</span>
          </h1>
          <p className="text-sm font-semibold text-emerald-200 inline-flex items-center gap-1.5">
            <Building2 className="w-4 h-4" />
            Portal Pengelolaan Masjid (DKM)
          </p>
        </div>

        <div className="w-48 h-2 bg-white/20 rounded-full mx-auto overflow-hidden">
          <motion.div
            initial={{ width: '15%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 2.5, ease: 'easeInOut' }}
            className="h-full bg-[#F59E0B] rounded-full"
          />
        </div>

        <div className="pt-2 flex flex-col gap-2">
          <Link
            href="/mosque/login"
            className="min-h-[44px] px-5 rounded-xl bg-white text-[#102F60] text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md"
          >
            Masuk ke Portal Masjid
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/" className="text-xs font-semibold text-white/80 hover:underline py-2">
            Kembali ke Portal Publik
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
