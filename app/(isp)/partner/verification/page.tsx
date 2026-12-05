'use client';

import { useApp } from '@/lib/store/AppContext';
import { IspVerificationBadge } from '@/packages/ui/StatusBadge';
import { CheckCircle2, Clock, Hourglass, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function IspVerificationPage() {
  const { ispPartners, ispSession } = useApp();
  const activeIsp = ispPartners.find((p) => p.id === ispSession.ispId) || ispPartners[0];
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-20 h-20 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center mx-auto">
          <Hourglass className="w-10 h-10" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Pendaftaran Berhasil!</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Terima kasih, <strong>{activeIsp.companyName}</strong>. Pendaftaran Anda telah kami terima dan sedang dalam proses verifikasi.
          </p>
        </div>

        <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1">
          <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-400">Estimasi Verifikasi</p>
          <p className="text-base font-extrabold text-[#15803D] dark:text-emerald-400">
            Maksimal 3 x 24 Jam
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setStatusModalOpen(true)}
            className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
          >
            Lihat Status
          </button>
          <Link
            href="/partner/dashboard"
            className="w-full min-h-[44px] rounded-xl text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] flex items-center justify-center hover:underline"
          >
            Kembali ke Beranda ISP
          </Link>
        </div>
      </div>

      {statusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Status Verifikasi Mitra ISP</h2>
              <button type="button" onClick={() => setStatusModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <IspVerificationBadge status={activeIsp.verificationStatus} />
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Data Perusahaan & NIB', done: true },
                { label: 'Kelengkapan Dokumen Legalitas ISP', done: true },
                { label: 'Tinjauan & Persetujuan Admin Platform', done: activeIsp.verificationStatus === 'APPROVED' },
              ].map((step) => (
                <div
                  key={step.label}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between"
                >
                  <span className="font-semibold">{step.label}</span>
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#B45309]" />
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
              Penugasan kampanye masjid baru dapat diterima setelah akun ISP berstatus Terverifikasi (APPROVED).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
