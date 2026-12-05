'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Stat, cardClass } from '@/components/portal/Controls';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/api/labels';
import { AGREEMENT_STATUS, ALLOCATION_PURPOSE, ALLOCATION_STATUS, PAYMENT_STATUS, PROGRAM_TYPE } from '@/lib/api/sponsorLabels';
import { useResource } from '@/lib/api/useResource';
import { adminGetAgreement } from '@sejuta/api-client';
import { useParams } from 'next/navigation';
import React from 'react';

export default function FinanceBudgetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const detail = useResource((signal) => adminGetAgreement(id, signal), [id]);
  const a = detail.data?.agreement;

  return (
    <FinanceShell title="Detail Anggaran" showBack backHref="/finance/budgets">
      {detail.error ? (
        <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
      ) : !detail.data || !a ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-4 text-xs">
          <section className={`${cardClass} space-y-1.5`}>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{a.agreement_number}</span>
              <Badge tone={AGREEMENT_STATUS[a.status].tone}>{AGREEMENT_STATUS[a.status].label}</Badge>
              <Badge tone={PAYMENT_STATUS[a.payment_status].tone}>{PAYMENT_STATUS[a.payment_status].label}</Badge>
            </div>
            <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">{a.title}</h2>
            <p className="text-[#5B6474] dark:text-slate-300">
              {a.sponsor_name} • {PROGRAM_TYPE[a.program_type]} • {formatDate(a.start_date)} – {formatDate(a.end_date)}
            </p>
            {a.restrictions && <p>Batasan penggunaan: {a.restrictions}</p>}
          </section>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Komitmen" value={formatRupiah(a.committed_amount, a.currency)} />
            <Stat label="Diterima" value={formatRupiah(a.funded_amount, a.currency)} tone="green" />
            <Stat label="Dialokasikan" value={formatRupiah(a.allocated_amount, a.currency)} />
            <Stat label="Sisa Dana" value={formatRupiah(a.available_amount, a.currency)} tone="amber" />
          </div>
          <section className={`${cardClass} space-y-2`}>
            <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Alokasi</h3>
            {detail.data.allocations.length === 0 ? (
              <p className="text-[#5B6474] dark:text-slate-300">Belum ada alokasi.</p>
            ) : (
              detail.data.allocations.map((al) => (
                <div key={al.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#102F60] dark:text-white tabular-nums">{formatRupiah(al.allocated_amount, al.currency)}</strong> • {ALLOCATION_PURPOSE[al.purpose]} •{' '}
                    {al.mosque_name ?? al.campaign_title ?? 'Layanan WiFi'} • {formatDateTime(al.created_at)}
                  </span>
                  <Badge tone={ALLOCATION_STATUS[al.status].tone}>{ALLOCATION_STATUS[al.status].label}</Badge>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </FinanceShell>
  );
}
