'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { interestStatusLabel } from '@/lib/api/labels';
import { useStoredReceipt } from '@/lib/api/receipt';
import { CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function KonfirmasiPage() {
  const { receipt, ready } = useStoredReceipt();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.reference);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <PublicShell title="Konfirmasi Pendaftaran" showBack backHref="/">
      <div className="max-w-lg mx-auto py-4">
        <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-5 shadow-xs">
          {ready && !receipt ? (
            <div className="space-y-3">
              <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Tidak Ada Pendaftaran Baru</h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
                Kode pendaftaran hanya ditampilkan sekali setelah formulir dikirim. Jika Anda sudah menyimpan kode, gunakan halaman pelacakan.
              </p>
            </div>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-[#15803D] text-white mx-auto flex items-center justify-center shadow-md">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Pendaftaran Berhasil!</h1>
                <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
                  Terima kasih, formulir minat Anda sudah kami terima dan tercatat untuk mendukung masjid pilihan mendapatkan Free WiFi. Team Official Sejuta Masjid Sejuta Wifi akan menghubungi Anda untuk memproses pemasangan WiFi rumah berbayar di luar platform.
                </p>
              </div>
            </>
          )}

          {receipt && (
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-left space-y-2.5 text-xs sm:text-sm">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-2 space-y-1.5">
                <span className="font-bold text-[#102F60] dark:text-white">Kode Pendaftaran</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#1769C2] break-all flex-1">{receipt.reference}</span>
                  <button
                    type="button"
                    onClick={copy}
                    className="min-h-[36px] px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Tersalin' : 'Salin'}
                  </button>
                </div>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Masjid</span>
                <span className="font-bold text-right">{receipt.mosqueName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Kampanye</span>
                <span className="font-bold text-right">{receipt.campaignTitle}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Status</span>
                <span className="font-bold text-right text-[#15803D]">{interestStatusLabel(receipt.status)}</span>
              </div>
              <p className="flex items-start gap-2 pt-1 text-[11px] text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Simpan kode ini. Kode hanya ditampilkan sekali dan diperlukan untuk melacak status pendaftaran Anda.
              </p>
            </div>
          )}

          <div className="space-y-2.5">
            <Link
              href="/tracking"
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
