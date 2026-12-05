'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat, cardClass } from '@/components/portal/Controls';
import { formatRupiah } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { getFinanceSummary } from '@sejuta/api-client';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

export default function AdminFinancePage() {
  const { me } = useAuth();
  const allowed = (me?.capabilities ?? []).includes('finance.summary.read');
  const summary = useResource((signal) => getFinanceSummary(signal), [], allowed);
  const s = summary.data;

  return (
    <AdminShell title="Keuangan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        {!allowed ? (
          <EmptyPanel title="Ringkasan keuangan hanya untuk peran keuangan dan auditor.">
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Pencatatan dan persetujuan dilakukan di portal Keuangan dengan pemisahan tugas.</p>
          </EmptyPanel>
        ) : summary.error ? (
          <ApiErrorPanel error={summary.error} onRetry={summary.reload} />
        ) : !s ? (
          <LoadingPanel />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Stat label="Total Penerimaan" value={formatRupiah(s.inflow_total, s.currency)} tone="green" />
              <Stat label="Total Penyaluran" value={formatRupiah(s.outflow_total, s.currency)} />
              <Stat label="Saldo Bersih" value={formatRupiah(s.net_total, s.currency)} tone={Number(s.net_total) < 0 ? 'red' : 'green'} />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="Belum Direkonsiliasi" value={s.unreconciled_count} tone={s.unreconciled_count > 0 ? 'amber' : 'green'} />
              <Stat label="Koreksi Menunggu" value={s.pending_adjustments} tone={s.pending_adjustments > 0 ? 'amber' : 'green'} />
              <Stat label="Invoice Belum Lunas" value={s.outstanding_invoices} tone={s.outstanding_invoices > 0 ? 'amber' : 'green'} />
              <Stat label="Settlement Menunggu" value={s.settlements_awaiting_approval} tone={s.settlements_awaiting_approval > 0 ? 'amber' : 'green'} />
            </div>
          </>
        )}
        <Link href="/finance/dashboard" className={`${cardClass} flex items-center justify-between gap-2 text-xs font-bold text-[#102F60] dark:text-white hover:border-[#15803D]`}>
          Buka Portal Keuangan
          <ArrowUpRight className="w-4 h-4 text-[#1769C2]" />
        </Link>
      </div>
    </AdminShell>
  );
}
