'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, cardClass, inputClass } from '@/components/portal/Controls';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import { AGREEMENT_STATUS, PAYMENT_STATUS, PROGRAM_TYPE } from '@/lib/api/sponsorLabels';
import { useResource } from '@/lib/api/useResource';
import { adminListAgreements } from '@sejuta/api-client';
import Link from 'next/link';
import React, { useState } from 'react';

export default function FinanceBudgetsPage() {
  const [status, setStatus] = useState('active');
  const list = useResource((signal) => adminListAgreements({ status: status || undefined }, signal), [status]);

  return (
    <FinanceShell title="Anggaran Program" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#5B6474] dark:text-slate-300">Dana sponsorship per perjanjian: komitmen, penerimaan, alokasi dan sisa dana.</p>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status perjanjian" className={`${inputClass} sm:w-48 font-bold`}>
            <option value="">Semua status</option>
            {Object.entries(AGREEMENT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
        {list.error ? (
          <ApiErrorPanel error={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <LoadingPanel />
        ) : list.data.length === 0 ? (
          <EmptyPanel title="Belum ada perjanjian sponsorship." />
        ) : (
          <div className="space-y-2">
            {list.data.map((a) => {
              const committed = Number(a.committed_amount);
              const funded = committed > 0 ? Math.min(100, (Number(a.funded_amount) / committed) * 100) : 0;
              const allocated = committed > 0 ? Math.min(100, (Number(a.allocated_amount) / committed) * 100) : 0;
              return (
                <Link key={a.id} href={`/finance/budgets/${a.id}`} className={`${cardClass} block space-y-2 text-xs hover:border-[#15803D]`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{a.agreement_number}</span>
                    <Badge tone={AGREEMENT_STATUS[a.status].tone}>{AGREEMENT_STATUS[a.status].label}</Badge>
                    <Badge tone={PAYMENT_STATUS[a.payment_status].tone}>{PAYMENT_STATUS[a.payment_status].label}</Badge>
                  </div>
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{a.title}</p>
                  <p className="text-[#5B6474] dark:text-slate-300">
                    {a.sponsor_name} • {PROGRAM_TYPE[a.program_type]} • {formatDate(a.start_date)} – {formatDate(a.end_date)}
                  </p>
                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#F5F7FA] dark:bg-[#0F1F3A] overflow-hidden" aria-hidden="true">
                      <div className="h-full bg-[#15803D]" style={{ width: `${funded}%` }} />
                    </div>
                    <div className="h-2 rounded-full bg-[#F5F7FA] dark:bg-[#0F1F3A] overflow-hidden" aria-hidden="true">
                      <div className="h-full bg-[#1769C2]" style={{ width: `${allocated}%` }} />
                    </div>
                    <p className="tabular-nums">
                      Komitmen {formatRupiah(a.committed_amount, a.currency)} • <span className="text-[#15803D] font-bold">diterima {formatRupiah(a.funded_amount, a.currency)}</span> •{' '}
                      <span className="text-[#1769C2] font-bold">dialokasikan {formatRupiah(a.allocated_amount, a.currency)}</span> • sisa {formatRupiah(a.available_amount, a.currency)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </FinanceShell>
  );
}
