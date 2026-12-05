'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, cardClass } from '@/components/portal/Controls';
import { formatRupiah } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { listFinancePartners } from '@sejuta/api-client';
import { Building2 } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

export default function FinancePartnersPage() {
  const partners = useResource((signal) => listFinancePartners(signal), []);

  return (
    <FinanceShell title="Mitra & Kontrak" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Mitra ISP yang terdaftar di platform beserta rekap settlement. Settlement baru dibuat di{' '}
          <Link href="/finance/payouts" className="font-bold text-[#1769C2] underline">Payout Mitra</Link>.
        </p>
        {partners.error ? (
          <ApiErrorPanel error={partners.error} onRetry={partners.reload} />
        ) : !partners.data ? (
          <LoadingPanel />
        ) : partners.data.length === 0 ? (
          <EmptyPanel title="Belum ada mitra ISP terdaftar." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {partners.data.map((p) => (
              <div key={p.id} className={`${cardClass} flex items-start gap-3 text-xs`}>
                <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-[#102F60] dark:text-white truncate">{p.name}</strong>
                    <Badge tone={p.status === 'active' ? 'green' : 'slate'}>{p.status}</Badge>
                  </div>
                  <p className="text-[#5B6474] dark:text-slate-300">{p.settlement_count} settlement</p>
                  <p className="tabular-nums">
                    Dibayar <strong className="text-[#15803D]">{formatRupiah(p.paid_amount)}</strong> • dalam proses{' '}
                    <strong className="text-[#B45309]">{formatRupiah(p.pending_amount)}</strong>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </FinanceShell>
  );
}
