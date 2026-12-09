'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { ArrowRight, CheckCircle2, FileText, ShieldCheck, Users, Wifi } from 'lucide-react';
import Link from 'next/link';

export default function CaraKerjaPage() {
  const steps = [
    {
      num: '1. Daftar Minat Berlangganan',
      desc: 'Rumah tangga di sekitar masjid mengisi formulir minat berlangganan internet rumah berbayar (tanpa transaksi di dalam platform web) dengan nomor WhatsApp aktif dan titik lokasi rumah di Google Maps.',
      icon: Users,
    },
    {
      num: '2. Target Tercapai (20 Minat Valid)',
      desc: 'Setiap masjid mengumpulkan minimal 20 formulir minat rumah tangga yang unik dan tervalidasi. Data duplikat atau yang ditarik tidak dihitung.',
      icon: CheckCircle2,
    },
    {
      num: '3. Dihubungi Team Official Sejuta Masjid Sejuta Wifi & Pemasangan Berbayar',
      desc: 'Team Official Sejuta Masjid Sejuta Wifi menghubungi setiap warga pendaftar untuk memproses pemasangan WiFi rumah berbayar sesuai paket langganan yang dipilih di luar platform.',
      icon: ShieldCheck,
    },
    {
      num: '4. Aktivasi Free WiFi Masjid 12 Bulan',
      desc: 'Melalui gotong royong 20 rumah tangga yang berlangganan internet rumah berbayar, masjid setempat memperoleh fasilitas Free WiFi selama 12 bulan setelah instalasi dan verifikasi aktivasi selesai.',
      icon: Wifi,
    },
  ];

  return (
    <PublicShell title="Cara Kerja Program" showBack backHref="/program">
      <div className="space-y-5 max-w-3xl mx-auto">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Cara Kerja Program
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Alur transparan dari pengisian formulir minat rumah tangga hingga aktivasi layanan masjid.
          </p>
        </div>

        <div className="space-y-3">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 flex items-start gap-4 shadow-xs"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[#102F60] dark:text-white">{s.num}</h2>
                  <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-xs sm:text-sm">
          <FileText className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
          <p className="text-[#172033] dark:text-slate-200 leading-relaxed">
            <strong>Perlindungan Privasi Data:</strong> Pengurus masjid tidak melihat nama, nomor WhatsApp, ataupun titik lokasi persis rumah Anda. Data hanya dikelola tim resmi platform dan tidak diteruskan ke ISP atau pihak lain.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/daftar-minat"
            className="flex-1 min-h-[44px] px-5 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            Isi Formulir Minat Berlangganan
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/faq"
            className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center"
          >
            Baca FAQ
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
