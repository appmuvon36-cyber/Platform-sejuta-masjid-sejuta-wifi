'use client';

import { IspShell } from '@/components/isp/IspShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { listMyIspJobs, type IspJobView } from '@sejuta/api-client';
import { CalendarClock, ChevronRight, RefreshCw, Router } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

const LABEL: Record<IspJobView['status'], string> = {
  assigned: 'Menunggu respons',
  accepted: 'Diterima',
  declined: 'Ditolak',
  scheduled: 'Terjadwal',
  in_progress: 'Dalam pengerjaan',
  completion_submitted: 'Menunggu verifikasi',
  returned: 'Perlu perbaikan',
  verified: 'Terverifikasi',
  cancelled: 'Dibatalkan',
  expired: 'Kedaluwarsa',
};

export default function IspJobsPage() {
  const [jobs, setJobs] = useState<IspJobView[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await listMyIspJobs();
      setJobs(rows);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Daftar pekerjaan tidak dapat dimuat.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listMyIspJobs()
      .then((rows) => {
        if (!active) return;
        setJobs(rows);
        setError(null);
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause : new Error('Daftar pekerjaan tidak dapat dimuat.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <IspShell title="Penugasan Instalasi" showBack backHref="/partner/dashboard">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-[#5B6474] dark:text-slate-300">Pekerjaan masjid yang secara aktif ditugaskan kepada organisasi ISP Anda.</p>
          <button type="button" onClick={() => void refresh()} disabled={loading} className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-2">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Perbarui
          </button>
        </div>
        {error ? <ApiErrorPanel error={error} onRetry={() => void refresh()} /> : null}
        {loading && !jobs ? <LoadingPanel label="Memuat penugasan ISP..." /> : null}
        {jobs && jobs.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-2">
            <Router className="w-8 h-8 mx-auto text-[#5B6474]" />
            <p className="text-sm font-bold text-[#102F60] dark:text-white">Belum ada penugasan aktif</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-400">Penugasan hanya muncul setelah ditetapkan dan diaktifkan oleh platform.</p>
          </div>
        ) : null}
        <div className="space-y-2.5">
          {jobs?.map((job) => (
            <Link key={job.id} href={`/partner/jobs/${job.id}`} className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2 hover:border-[#1769C2]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{job.mosque_name}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">ID pekerjaan {job.id}</p>
                </div>
                <span className="text-[10px] font-bold text-[#1769C2] dark:text-[#56B8E8]">{LABEL[job.status]}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#5B6474] dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5" /> {job.scheduled_at ? new Date(job.scheduled_at).toLocaleString('id-ID') : 'Belum dijadwalkan'}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </IspShell>
  );
}
