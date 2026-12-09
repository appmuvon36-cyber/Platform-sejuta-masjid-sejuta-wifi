'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Stat, cardClass } from '@/components/portal/Controls';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import {
  AGREEMENT_STATUS,
  ALLOCATION_PURPOSE,
  ALLOCATION_STATUS,
  PAYMENT_STATUS,
  PROGRAM_TYPE,
  SERVICE_STATUS,
} from '@/lib/api/sponsorLabels';
import { useResource } from '@/lib/api/useResource';
import { useSponsorMember } from '@/lib/auth/usePortalMember';
import { getSponsorAgreement } from '@sejuta/api-client';
import { Building2, FileText, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export default function SponsorProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const member = useSponsorMember();
  const detail = useResource((signal) => getSponsorAgreement(id, signal), [id], member);
  const agreement = detail.data?.agreement;

  return (
    <SponsorShell title="Detail Program" showBack backHref="/sponsor/programs">
      {detail.error ? (
        <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
      ) : !detail.data || !agreement ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-4">
          <section className={`${cardClass} space-y-2`}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={AGREEMENT_STATUS[agreement.status]?.tone ?? 'slate'}>
                {AGREEMENT_STATUS[agreement.status]?.label ?? agreement.status}
              </Badge>
              <Badge tone={PAYMENT_STATUS[agreement.payment_status]?.tone ?? 'slate'}>
                {PAYMENT_STATUS[agreement.payment_status]?.label ?? agreement.payment_status}
              </Badge>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">{agreement.title}</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              {agreement.agreement_number} • {PROGRAM_TYPE[agreement.program_type] ?? agreement.program_type} •{' '}
              {formatDate(agreement.start_date)} – {formatDate(agreement.end_date)}
            </p>
            {agreement.restrictions && (
              <p className="text-xs rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] p-3 text-[#102F60] dark:text-slate-200 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                <span>
                  <strong>Ketentuan dana terikat:</strong> {agreement.restrictions}
                </span>
              </p>
            )}
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat label="Komitmen" value={formatRupiah(agreement.committed_amount, agreement.currency)} />
            <Stat label="Dana Diterima" value={formatRupiah(agreement.funded_amount, agreement.currency)} tone="green" />
            <Stat label="Teralokasi" value={formatRupiah(agreement.allocated_amount, agreement.currency)} />
          </section>

          <section className="space-y-2">
            <h2 className="font-bold text-sm text-[#102F60] dark:text-white inline-flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#15803D]" /> Alokasi ke Masjid ({detail.data.allocations.length})
            </h2>
            {detail.data.allocations.length === 0 ? (
              <EmptyPanel title="Belum ada alokasi">Tim platform akan mengalokasikan dana ke kampanye masjid terverifikasi.</EmptyPanel>
            ) : (
              <div className="space-y-2">
                {detail.data.allocations.map((a) => (
                  <div key={a.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-2`}>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{a.mosque_name ?? 'Program umum'}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                        {a.campaign_title ?? ALLOCATION_PURPOSE[a.purpose] ?? a.purpose} • {formatDate(a.approved_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold tabular-nums">{formatRupiah(a.allocated_amount, a.currency)}</span>
                      <Badge tone={ALLOCATION_STATUS[a.status]?.tone ?? 'slate'}>{ALLOCATION_STATUS[a.status]?.label ?? a.status}</Badge>
                      {a.service_status && (
                        <Badge tone={SERVICE_STATUS[a.service_status]?.tone ?? 'slate'}>
                          {SERVICE_STATUS[a.service_status]?.label ?? a.service_status}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="font-bold text-sm text-[#102F60] dark:text-white inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#15803D]" /> Laporan Dampak ({detail.data.impact_reports.length})
            </h2>
            {detail.data.impact_reports.length === 0 ? (
              <EmptyPanel title="Belum ada laporan dampak terbit" />
            ) : (
              <div className="space-y-2">
                {detail.data.impact_reports.map((r) => (
                  <Link key={r.id} href="/sponsor/reports" className={`${cardClass} block hover:border-[#15803D]`}>
                    <p className="text-sm font-bold text-[#102F60] dark:text-white">{r.title}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                      Periode {formatDate(r.period_start)} – {formatDate(r.period_end)} • {r.metrics.mosques_reached} masjid •{' '}
                      {r.metrics.services_active} layanan aktif
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </SponsorShell>
  );
}
