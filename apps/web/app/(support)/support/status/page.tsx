'use client';

import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, secondaryButton } from '@/components/portal/Controls';
import { SupportShell } from '@/components/support/SupportShell';
import { formatDateTime } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { getReadiness } from '@sejuta/api-client';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';

export default function SupportServiceStatusPage() {
  const health = useResource(
    async (signal) => ({ ...(await getReadiness(signal)), checkedAt: new Date().toISOString() }),
    [],
  );
  const data = health.data;
  const ok = data?.status === 'ok';
  const rows = data
    ? [
        { label: 'API Platform', up: true },
        { label: 'Database', up: data.checks.database },
        { label: 'Layanan Login & Kunci Identitas', up: data.checks.identity_keys },
      ]
    : [];

  return (
    <SupportShell title="Status Layanan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        {health.error ? (
          <ApiErrorPanel error={health.error} onRetry={health.reload} />
        ) : !data ? (
          <LoadingPanel label="Memeriksa layanan..." />
        ) : (
          <>
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 text-center space-y-2">
              <div className={`w-12 h-12 mx-auto rounded-full text-white flex items-center justify-center ${ok ? 'bg-[#15803D]' : 'bg-[#B45309]'}`}>
                {ok ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
              </div>
              <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">
                {ok ? 'Seluruh Layanan Berjalan Normal' : 'Sebagian Layanan Terganggu'}
              </h2>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">Diperiksa: {formatDateTime(data.checkedAt)}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {rows.map((row) => (
                <div key={row.label} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#102F60] dark:text-white">{row.label}</span>
                  <Badge tone={row.up ? 'green' : 'red'}>{row.up ? 'Normal' : 'Terganggu'}</Badge>
                </div>
              ))}
            </div>
          </>
        )}
        <button type="button" onClick={health.reload} disabled={health.loading} className={`${secondaryButton} w-full`}>
          <RefreshCw className="w-4 h-4" /> Periksa Ulang
        </button>
      </div>
    </SupportShell>
  );
}
