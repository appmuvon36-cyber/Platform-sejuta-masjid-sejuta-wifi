'use client';

import { listMyIspApplications, type PartnerApplicationReceipt } from '@sejuta/api-client/partner';
import { AlertCircle, CheckCircle2, Clock, Hourglass, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const STATUS_LABEL: Record<PartnerApplicationReceipt['application_status'], string> = {
  draft: 'Draft',
  submitted: 'Terkirim',
  under_review: 'Sedang Ditinjau',
  changes_required: 'Memerlukan Perbaikan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  suspended: 'Ditangguhkan',
  terminated: 'Diakhiri',
};

export default function IspVerificationPage() {
  const [application, setApplication] = useState<PartnerApplicationReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listMyIspApplications(controller.signal)
      .then((items) => setApplication(items[0] ?? null))
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Status aplikasi tidak dapat dimuat.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const isApproved = application?.application_status === 'approved';
  const isRejected = application?.application_status === 'rejected';

  return (
    <main className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] flex items-center justify-center p-4">
      <section className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-20 h-20 rounded-full bg-[#EFF6FF] dark:bg-blue-950/50 text-[#1769C2] dark:text-[#56B8E8] flex items-center justify-center mx-auto">
          {loading ? <Loader2 className="w-10 h-10 animate-spin" /> : isApproved ? <CheckCircle2 className="w-10 h-10" /> : isRejected ? <AlertCircle className="w-10 h-10" /> : <Hourglass className="w-10 h-10" />}
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Status Pendaftaran Mitra ISP</h1>
          {loading ? (
            <p className="text-sm text-[#5B6474] dark:text-slate-300">Memuat status aplikasi…</p>
          ) : error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>
          ) : application ? (
            <>
              <p className="text-sm font-bold text-[#102F60] dark:text-white">{application.organization_name}</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Status: <strong>{STATUS_LABEL[application.application_status]}</strong>
              </p>
            </>
          ) : (
            <p className="text-sm text-[#5B6474] dark:text-slate-300">Belum ada aplikasi ISP yang terdaftar pada akun ini.</p>
          )}
        </div>

        {application && (
          <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-left space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5B6474] dark:text-slate-400">Dibuat</span>
              <span className="font-semibold">{new Date(application.created_at).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5B6474] dark:text-slate-400">Diperbarui</span>
              <span className="font-semibold">{new Date(application.updated_at).toLocaleString('id-ID')}</span>
            </div>
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex items-start gap-2 text-xs text-[#5B6474] dark:text-slate-300">
              <Clock className="w-4 h-4 shrink-0" />
              {isApproved
                ? 'Aplikasi disetujui. Aktivasi operasional tetap menunggu verifikasi coverage, paket, dan kontrak.'
                : isRejected
                  ? 'Aplikasi ditolak. Hubungi tim platform melalui kanal dukungan resmi.'
                  : 'Aplikasi sedang diproses. Status hanya berubah setelah tindakan verifikasi oleh platform.'}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {!application || application.application_status === 'draft' || application.application_status === 'changes_required' ? (
            <Link href="/partner/register" className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold flex items-center justify-center">
              Lanjutkan Pendaftaran
            </Link>
          ) : null}
          <Link href="/partner/login" className="w-full min-h-[44px] rounded-xl text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] flex items-center justify-center hover:underline">
            Kembali ke Login ISP
          </Link>
        </div>
      </section>
    </main>
  );
}
