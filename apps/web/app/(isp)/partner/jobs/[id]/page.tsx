'use client';

import { IspShell } from '@/components/isp/IspShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  acceptIspJob,
  declineIspJob,
  getMyIspJob,
  scheduleIspJob,
  setIspJobInProgress,
  type IspJobView,
} from '@sejuta/api-client';
import { AlertCircle, CalendarClock, CheckCircle2, Clock, Loader2, MapPin, PlayCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';

const STATUS: Record<IspJobView['status'], string> = {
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

export default function IspJobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [job, setJob] = useState<IspJobView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [reason, setReason] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  const refresh = async () => {
    setError(null);
    try {
      setJob(await getMyIspJob(id));
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Detail penugasan tidak dapat dimuat.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    getMyIspJob(id)
      .then((row) => {
        if (!active) return;
        setJob(row);
        setError(null);
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause : new Error('Detail penugasan tidak dapat dimuat.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const runAction = async (action: () => Promise<IspJobView>) => {
    setBusy(true);
    setError(null);
    try {
      setJob(await action());
      setReason('');
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Tindakan penugasan gagal.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <IspShell title="Detail Penugasan" showBack backHref="/partner/jobs">
      <div className="max-w-2xl mx-auto space-y-4">
        {loading && !job ? <LoadingPanel label="Memuat detail penugasan..." /> : null}
        {error ? <ApiErrorPanel error={error} onRetry={() => void refresh()} /> : null}
        {job ? (
          <>
            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">{job.mosque_name}</h1>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">ID pekerjaan {job.id}</p>
                </div>
                <span className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8]">{STATUS[job.status]}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3">
                  <p className="text-[10px] text-[#5B6474] dark:text-slate-400">Prioritas</p>
                  <p className="font-extrabold">{job.priority}</p>
                </div>
                <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3">
                  <p className="text-[10px] text-[#5B6474] dark:text-slate-400">Jenis pekerjaan</p>
                  <p className="font-extrabold">Instalasi WiFi Masjid</p>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <p className="flex items-center gap-2"><CalendarClock className="w-4 h-4 text-[#1769C2]" /> Jadwal: {job.scheduled_at ? new Date(job.scheduled_at).toLocaleString('id-ID') : 'Belum ditetapkan'}</p>
                <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#1769C2]" /> Batas pekerjaan: {job.due_at ? new Date(job.due_at).toLocaleString('id-ID') : 'Tidak ditentukan'}</p>
                <p className="flex items-center gap-2"><MapPin className="w-4 h-4 text-[#1769C2]" /> Akses penugasan berakhir: {new Date(job.access_expires_at).toLocaleString('id-ID')}</p>
              </div>
              <p className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/25 p-3 text-[11px] text-blue-800 dark:text-blue-200">
                Detail ini hanya memuat informasi instalasi masjid. Data rumah tangga dan kontak pribadi tidak disertakan dalam proyeksi pekerjaan ini.
              </p>
            </section>

            {job.status === 'assigned' ? (
              <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
                <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Respons Penugasan</h2>
                <label className="block space-y-1">
                  <span className="text-xs font-bold">Alasan penolakan (jika menolak)</span>
                  <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={1000} className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 text-xs" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void runAction(() => acceptIspJob(job.id))} className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"><CheckCircle2 className="w-4 h-4" /> Terima Penugasan</button>
                  <button type="button" disabled={busy || reason.trim().length < 5} onClick={() => void runAction(() => declineIspJob(job.id, reason.trim()))} className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"><XCircle className="w-4 h-4" /> Tolak</button>
                </div>
              </section>
            ) : null}

            {job.status === 'accepted' ? (
              <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
                <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Jadwalkan Instalasi</h2>
                <label className="block space-y-1">
                  <span className="text-xs font-bold">Tanggal dan waktu</span>
                  <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy || !scheduledAt} onClick={() => void runAction(() => scheduleIspJob(job.id, new Date(scheduledAt).toISOString()))} className="min-h-[44px] px-4 rounded-xl bg-[#1769C2] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"><CalendarClock className="w-4 h-4" /> Simpan Jadwal</button>
                  <button type="button" disabled={busy} onClick={() => void runAction(() => setIspJobInProgress(job.id))} className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"><PlayCircle className="w-4 h-4" /> Mulai Pengerjaan</button>
                </div>
              </section>
            ) : null}

            {job.status === 'scheduled' || job.status === 'returned' ? (
              <button type="button" disabled={busy} onClick={() => void runAction(() => setIspJobInProgress(job.id))} className="w-full min-h-[46px] rounded-xl bg-[#1769C2] text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"><PlayCircle className="w-4 h-4" /> Mulai Pengerjaan</button>
            ) : null}

            {job.status === 'in_progress' ? (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 p-4 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Pengiriman bukti instalasi dan penyelesaian akan dibuka setelah worker pemindaian bukti dan verifikasi platform terintegrasi.
              </div>
            ) : null}
          </>
        ) : null}
        {busy ? <p className="text-xs text-[#5B6474] inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Memproses perubahan status…</p> : null}
        {!loading && !job && !error ? <Link href="/partner/jobs" className="text-xs text-[#1769C2]">Kembali ke daftar pekerjaan</Link> : null}
      </div>
    </IspShell>
  );
}
