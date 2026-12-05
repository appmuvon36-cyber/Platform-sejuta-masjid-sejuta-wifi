'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import { IspVerificationBadge } from '@/packages/ui/StatusBadge';
import {
  BarChart3,
  ChevronRight,
  ClipboardList,
  Map,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';

export default function IspDashboardPage() {
  const { ispPartners, ispSession, ispJobs } = useApp();
  const activeIsp = ispPartners.find((p) => p.id === ispSession.ispId) || ispPartners[0];
  const myJobs = ispJobs.filter((j) => j.ispId === activeIsp.id);

  const newOrTotalAssignments = myJobs.length;
  const activeInstallations = myJobs.filter((j) => j.status === 'BERJALAN' || j.status === 'BARU').length;
  const completedJobs = myJobs.filter((j) => j.status === 'SELESAI').length;

  const avgPct =
    myJobs.length > 0
      ? Math.round(myJobs.reduce((acc, j) => acc + j.progressPct, 0) / myJobs.length)
      : 0;

  return (
    <IspShell>
      <div className="space-y-5">
        {/* Greeting Header (Screen 08) */}
        <section className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Halo, {activeIsp.companyName} 👋
          </h1>
          <IspVerificationBadge status={activeIsp.verificationStatus} />
        </section>

        {/* PRD Restricted Access Compliance Banner */}
        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 text-xs text-[#102F60] dark:text-slate-200 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Akses Penugasan Terkontrol:</strong> Anda hanya menerima kampanye masjid &amp; data rumah tangga tervalidasi yang ditugaskan resmi oleh platform sesuai persetujuan pemohon.
          </p>
        </section>

        {/* 3 KPI Cards (Screen 08) */}
        <section className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-[#56B8E8] tabular-nums">
              {newOrTotalAssignments}
            </p>
            <p className="text-xs font-semibold">Penugasan</p>
          </div>
          <div className="rounded-2xl bg-[#FEF3C7] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#B45309] dark:text-amber-300 tabular-nums">
              {activeInstallations}
            </p>
            <p className="text-xs font-semibold">Instalasi</p>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {completedJobs}
            </p>
            <p className="text-xs font-semibold">Aktif</p>
          </div>
        </section>

        {/* Progres Bulan Ini (Screen 08) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white">
              Progres Bulan Ini
            </h2>
            <span className="text-sm font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {avgPct}%
            </span>
          </div>
          <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#10B981]"
              style={{ width: `${avgPct}%` }}
            />
          </div>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
            Tingkat SLA kepatuhan waktu respons &amp; instalasi: <strong>{activeIsp.slaPercent}%</strong>
          </p>
        </section>

        {/* Action Cards (Screen 08) */}
        <section className="space-y-3">
          <Link
            href="/partner/jobs"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#102F60] dark:text-white">Penugasan Baru &amp; Berjalan</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                  {newOrTotalAssignments} kampanye masjid ditugaskan
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
          </Link>

          <Link
            href="/partner/installations"
            className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#102F60] dark:text-white">Instalasi Berjalan</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                  {activeInstallations} lokasi menunggu pembaruan tahap &amp; bukti kerja
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
          </Link>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/partner/coverage"
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="flex items-center gap-3">
                <Map className="w-5 h-5 text-[#15803D]" />
                <div>
                  <p className="font-bold text-sm text-[#102F60] dark:text-white">Cakupan &amp; Paket</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-400">Peta FTTH/FWA</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#5B6474]" />
            </Link>

            <Link
              href="/partner/reports"
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="flex items-center gap-3">
                <BarChart3 className="w-5 h-5 text-[#1769C2]" />
                <div>
                  <p className="font-bold text-sm text-[#102F60] dark:text-white">Laporan &amp; Komisi</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-400">SLA &amp; settlement</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#5B6474]" />
            </Link>
          </div>
        </section>
      </div>
    </IspShell>
  );
}
