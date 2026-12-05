'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import { IspJobStatusBadge } from '@/packages/ui/StatusBadge';
import { ChevronRight, Image as ImageIcon, Wrench } from 'lucide-react';
import Link from 'next/link';

export default function IspInstallationsOverviewPage() {
  const { ispJobs, ispSession } = useApp();
  const myJobs = ispJobs.filter((j) => j.ispId === ispSession.ispId);

  return (
    <IspShell title="Progres Instalasi" showBack backHref="/partner/dashboard">
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#102F60] text-white p-4 flex items-center gap-3">
          <Wrench className="w-6 h-6 text-[#56B8E8] shrink-0" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-sm">Monitoring Workflow 6 Tahap Instalasi</p>
            <p className="text-slate-200">
              Pilih lokasi masjid untuk memperbarui tahap pekerjaan, catatan lapangan, dan dokumentasi bukti teknis.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {myJobs.map((job) => (
            <Link
              key={job.id}
              href={`/partner/installations/${job.id}`}
              className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#15803D] transition shadow-xs"
            >
              <div className="flex items-start gap-3.5">
                <img
                  src={job.imageUrl}
                  alt={job.mosqueName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white truncate">
                      {job.mosqueName}
                    </h2>
                    <IspJobStatusBadge status={job.status} />
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#10B981]"
                        style={{ width: `${job.progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5 text-[#1769C2]" />
                        {job.evidenceFiles.length} foto bukti kerja
                      </span>
                      <span className="font-bold text-[#15803D] dark:text-emerald-400">
                        {job.progressPct}%
                      </span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0 self-center" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </IspShell>
  );
}
