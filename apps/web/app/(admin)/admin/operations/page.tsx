'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDateTime } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { getReadiness, listOperationalQueues } from '@sejuta/api-client';
import { ChevronRight, Database, KeyRound, RefreshCw, Server } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect } from 'react';

const REFRESH_MS = 30_000;

function StatusTile({ label, ok, icon: Icon }: { label: string; ok: boolean; icon: typeof Server }) {
  return (
    <div
      className={`rounded-2xl border p-4 flex flex-col items-center text-center gap-2 ${
        ok
          ? 'bg-[#ECFDF5] dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900'
          : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800'
      }`}
    >
      <div className={`w-10 h-10 rounded-xl bg-white dark:bg-[#142646] flex items-center justify-center shadow-xs ${ok ? 'text-[#15803D]' : 'text-red-600'}`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-xs font-extrabold text-[#102F60] dark:text-white">{label}</p>
      <span className={`text-[11px] font-bold ${ok ? 'text-[#15803D] dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}`}>
        {ok ? 'Normal' : 'Terganggu'}
      </span>
    </div>
  );
}

export default function AdminOperationsPage() {
  const readiness = useResource(
    async (signal) => ({ ...(await getReadiness(signal)), checkedAt: new Date().toISOString() }),
    [],
  );
  const queues = useResource((signal) => listOperationalQueues(signal), []);
  const { reload } = readiness;

  useEffect(() => {
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const checkedAt = readiness.data?.checkedAt ?? null;

  return (
    <AdminShell title="Monitoring Operasional" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Pemeriksaan kesiapan langsung dari API, diperbarui tiap 30 detik.
            {checkedAt ? ` Terakhir: ${formatDateTime(checkedAt)}.` : ''}
          </p>
          <button
            type="button"
            onClick={reload}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${readiness.loading ? 'animate-spin' : ''}`} />
            Periksa
          </button>
        </div>

        {readiness.error ? (
          <ApiErrorPanel error={readiness.error} onRetry={reload} />
        ) : !readiness.data ? (
          <LoadingPanel label="Memeriksa layanan..." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <StatusTile label="API Platform" ok={readiness.data.status === 'ok'} icon={Server} />
            <StatusTile label="Database" ok={readiness.data.checks.database} icon={Database} />
            <StatusTile label="Kunci Identitas (JWKS)" ok={readiness.data.checks.identity_keys} icon={KeyRound} />
          </div>
        )}

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Antrean Kerja</h2>
          {queues.error ? (
            <ApiErrorPanel error={queues.error} onRetry={queues.reload} />
          ) : !queues.data ? (
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Memuat antrean...</p>
          ) : (
            <div className="space-y-2">
              {queues.data.map((q) => (
                <Link
                  key={q.key}
                  href={q.link_path}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex items-center justify-between gap-2 text-xs hover:ring-1 hover:ring-[#15803D]"
                >
                  <span className="font-semibold text-[#102F60] dark:text-white">{q.label}</span>
                  <span className="inline-flex items-center gap-1">
                    <strong className={`tabular-nums ${q.count > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}>{q.count}</strong>
                    <ChevronRight className="w-4 h-4 text-[#5B6474]" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
