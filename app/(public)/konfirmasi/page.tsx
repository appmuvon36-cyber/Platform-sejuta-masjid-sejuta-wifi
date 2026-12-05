'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function KonfirmasiContent() {
  const params = useSearchParams();
  const code = params.get('code') || '';
  const { interests, mosques } = useApp();

  const record = interests.find((i) => i.trackingCode === code) || interests[0];
  const mosque = mosques.find((m) => m.id === record?.mosqueId) || mosques[0];

  return (
    <PublicShell title="Konfirmasi Pendaftaran" showBack backHref="/">
      <div className="max-w-lg mx-auto py-4">
        <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-5 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-[#15803D] text-white mx-auto flex items-center justify-center shadow-md">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
              Pendaftaran Berhasil!
            </h1>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Terima kasih, formulir minat Anda sudah kami terima dan tercatat untuk mendukung masjid pilihan mendapatkan Free WiFi. Tim Super Admin akan menghubungi Anda melalui WhatsApp untuk memproses pemasangan WiFi rumah berbayar sesuai paket pilihan di luar platform. Pantau perkembangannya melalui kode pendaftaran di bawah ini.
            </p>
          </div>

          {record && (
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-left space-y-2.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-2">
                <span className="font-bold text-[#102F60] dark:text-white">Detail Pendaftaran</span>
                <span className="font-mono font-bold text-[#1769C2]">{record.trackingCode}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Masjid</span>
                <span className="font-bold text-right">{mosque.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Nama</span>
                <span className="font-bold text-right">{record.fullName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">No. WhatsApp</span>
                <span className="font-bold text-right">{record.phone}</span>
              </div>
              <div className="flex justify-between items-center gap-2 pt-1">
                <span className="text-[#5B6474] dark:text-slate-400">Status</span>
                <InterestStatusBadge status={record.status} />
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <Link
              href={`/tracking?code=${encodeURIComponent(record?.trackingCode || '')}`}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold flex items-center justify-center"
            >
              Pantau Status Pendaftaran
            </Link>
            <Link
              href="/"
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold text-[#172033] dark:text-white flex items-center justify-center"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}

export default function KonfirmasiPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat konfirmasi...</div>}>
      <KonfirmasiContent />
    </Suspense>
  );
}
