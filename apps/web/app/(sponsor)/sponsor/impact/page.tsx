'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat, cardClass } from '@/components/portal/Controls';
import { ImpactMetricsGrid } from '@/components/sponsor/ImpactMetricsGrid';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { useSponsorMember } from '@/lib/auth/usePortalMember';
import { getSponsorSummary, listSponsorImpactReports } from '@sejuta/api-client';
import { ShieldCheck } from 'lucide-react';

export default function SponsorImpactPage() {
  const member = useSponsorMember();
  const summary = useResource((signal) => getSponsorSummary(signal), [], member);
  const reports = useResource((signal) => listSponsorImpactReports(signal), [], member);
  const latest = reports.data?.[0];

  return (
    <SponsorShell title="Dampak & Manfaat" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <h2 className="font-bold text-sm text-[#102F60] dark:text-white">Capaian Saat Ini</h2>
        {summary.error ? (
          <ApiErrorPanel error={summary.error} onRetry={summary.reload} />
        ) : !summary.data ? (
          <LoadingPanel />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Masjid Didukung" value={summary.data.mosques_reached} tone="green" />
            <Stat label="Layanan WiFi Aktif" value={summary.data.services_active} tone="green" />
            <Stat label="Program Aktif" value={summary.data.active_agreements} />
            <Stat label="Dana Teralokasi" value={formatRupiah(summary.data.allocated_amount)} />
          </div>
        )}

        <h2 className="font-bold text-sm text-[#102F60] dark:text-white">Laporan Dampak Terakhir</h2>
        {reports.error ? (
          <ApiErrorPanel error={reports.error} onRetry={reports.reload} />
        ) : !reports.data ? (
          <LoadingPanel />
        ) : !latest ? (
          <EmptyPanel title="Belum ada laporan dampak terbit" />
        ) : (
          <section className={`${cardClass} space-y-3`}>
            <div>
              <p className="text-sm font-bold text-[#102F60] dark:text-white">{latest.title}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {latest.agreement_number} • {formatDate(latest.period_start)} – {formatDate(latest.period_end)}
              </p>
            </div>
            <ImpactMetricsGrid metrics={latest.metrics} />
            {latest.narrative && <p className="text-xs leading-relaxed whitespace-pre-line">{latest.narrative}</p>}
          </section>
        )}

        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-2.5 text-xs text-[#102F60] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p>Semua angka dampak bersifat agregat. Data pribadi warga tidak pernah dibagikan kepada sponsor.</p>
        </section>
      </div>
    </SponsorShell>
  );
}
