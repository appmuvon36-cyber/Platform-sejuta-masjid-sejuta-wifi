'use client';

import { IspShell } from '@/components/isp/IspShell';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat, cardClass, secondaryButton } from '@/components/portal/Controls';
import { formatDate } from '@/lib/api/labels';
import { JOB_STATUS } from '@/lib/api/ispLabels';
import { useResource } from '@/lib/api/useResource';
import { useIspMember } from '@/lib/auth/usePortalMember';
import { listMyIspJobs } from '@sejuta/api-client';
import { Printer } from 'lucide-react';

export default function IspReportsPage() {
  const member = useIspMember();
  const jobs = useResource((signal) => listMyIspJobs(signal), [], member);
  const all = jobs.data ?? [];
  const count = (status: string) => all.filter((j) => j.status === status).length;
  const onTime = all.filter((j) => j.completed_at && j.due_at && j.completed_at <= j.due_at).length;
  const completed = all.filter((j) => j.completed_at).length;

  return (
    <IspShell title="Laporan & Kinerja" showBack backHref="/partner/dashboard">
      <div className="space-y-4">
        <div className="flex justify-end print:hidden">
          <button type="button" onClick={() => window.print()} disabled={!jobs.data} className={secondaryButton}>
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>
        </div>
        {jobs.error ? (
          <ApiErrorPanel error={jobs.error} onRetry={jobs.reload} />
        ) : !jobs.data ? (
          <LoadingPanel />
        ) : all.length === 0 ? (
          <EmptyPanel title="Belum ada penugasan dari platform" />
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Total Penugasan" value={all.length} />
              <Stat label="Terverifikasi" value={count('verified')} tone="green" />
              <Stat label="Menunggu Verifikasi" value={count('completion_submitted')} tone="amber" />
              <Stat label="Selesai Tepat Waktu" value={completed ? `${Math.round((onTime / completed) * 100)}%` : '-'} />
            </div>
            <section className={`${cardClass} overflow-x-auto`}>
              <table className="w-full text-xs">
                <thead className="text-left text-[#5B6474] dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Masjid</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Tenggat</th>
                    <th className="py-2 pr-3">Selesai</th>
                    <th className="py-2">Diverifikasi</th>
                  </tr>
                </thead>
                <tbody>
                  {all.map((j) => (
                    <tr key={j.id} className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                      <td className="py-2 pr-3 font-bold">{j.mosque_name}</td>
                      <td className="py-2 pr-3">{JOB_STATUS[j.status]}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatDate(j.due_at)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatDate(j.completed_at)}</td>
                      <td className="py-2 tabular-nums">{formatDate(j.verified_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
              Rincian settlement dan pembayaran mitra dikelola tim keuangan platform dan disampaikan secara resmi.
            </p>
          </>
        )}
      </div>
    </IspShell>
  );
}
