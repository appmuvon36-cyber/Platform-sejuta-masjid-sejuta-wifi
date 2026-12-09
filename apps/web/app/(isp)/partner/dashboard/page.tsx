'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useMyPartner } from '@/components/isp/useMyPartner';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge } from '@/components/portal/Controls';
import { OPEN_JOB, PARTNER_APPLICATION_STATUS } from '@/lib/api/ispLabels';
import { useResource } from '@/lib/api/useResource';
import { useIspMember } from '@/lib/auth/usePortalMember';
import { listMyIspJobs } from '@sejuta/api-client';
import { BarChart3, ChevronRight, ClipboardList, ShieldCheck, Wrench } from 'lucide-react';
import Link from 'next/link';

export default function IspDashboardPage() {
  const { partner } = useMyPartner();
  const member = useIspMember();
  const jobs = useResource((signal) => listMyIspJobs(signal), [], member);
  const all = jobs.data ?? [];
  const waiting = all.filter((j) => j.status === 'assigned').length;
  const open = all.filter((j) => OPEN_JOB.includes(j.status)).length;
  const verified = all.filter((j) => j.status === 'verified').length;

  return (
    <IspShell>
      <div className="space-y-5">
        <section className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Halo, {partner?.organization_name ?? 'Mitra ISP'} 👋</h1>
          {partner && (
            <Badge tone={partner.application_status === 'approved' ? 'green' : 'amber'}>
              {PARTNER_APPLICATION_STATUS[partner.application_status]}
            </Badge>
          )}
        </section>

        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 text-xs text-[#102F60] dark:text-slate-200 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Akses Penugasan Terkontrol:</strong> Anda hanya menerima pekerjaan instalasi WiFi masjid yang ditugaskan
            resmi oleh platform. Data rumah tangga tidak dibagikan kepada mitra ISP.
          </p>
        </section>

        {jobs.error ? (
          <ApiErrorPanel error={jobs.error} onRetry={jobs.reload} />
        ) : !jobs.data ? (
          <LoadingPanel />
        ) : (
          <section className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
              <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-[#56B8E8] tabular-nums">{waiting}</p>
              <p className="text-xs font-semibold">Menunggu Respons</p>
            </div>
            <div className="rounded-2xl bg-[#FEF3C7] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 text-center space-y-1">
              <p className="text-2xl sm:text-3xl font-extrabold text-[#B45309] dark:text-amber-300 tabular-nums">{open}</p>
              <p className="text-xs font-semibold">Berjalan</p>
            </div>
            <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
              <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">{verified}</p>
              <p className="text-xs font-semibold">Terverifikasi</p>
            </div>
          </section>
        )}

        <section className="space-y-3">
          {[
            { href: '/partner/jobs', title: 'Penugasan Masjid', sub: `${all.length} pekerjaan dari platform`, icon: ClipboardList },
            { href: '/partner/installations', title: 'Progres Instalasi', sub: `${open} lokasi menunggu pembaruan tahap & bukti kerja`, icon: Wrench },
            { href: '/partner/reports', title: 'Laporan & Kinerja', sub: 'Rekap status penugasan', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition shadow-xs"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#102F60] dark:text-white">{item.title}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">{item.sub}</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
              </Link>
            );
          })}
        </section>
      </div>
    </IspShell>
  );
}
