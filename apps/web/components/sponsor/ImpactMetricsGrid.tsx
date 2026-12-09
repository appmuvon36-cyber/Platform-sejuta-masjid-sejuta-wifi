'use client';

import { Stat } from '@/components/portal/Controls';
import { formatRupiah } from '@/lib/api/labels';
import type { ImpactReportView } from '@sejuta/api-client';

/** The frozen, non-PII metrics of one impact report. */
export function ImpactMetricsGrid({ metrics }: { metrics: ImpactReportView['metrics'] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <Stat label="Masjid Terjangkau" value={metrics.mosques_reached} tone="green" />
      <Stat label="Kampanye Didukung" value={metrics.campaigns_supported} />
      <Stat label="Layanan Didanai" value={metrics.services_funded} />
      <Stat label="Layanan Aktif" value={metrics.services_active} tone="green" />
      <Stat label="Jumlah Alokasi" value={metrics.allocation_count} />
      <Stat label="Dana Teralokasi" value={formatRupiah(metrics.allocated_amount)} />
      <Stat label="Dana Diterima" value={formatRupiah(metrics.funded_amount)} />
      <Stat label="Komitmen" value={formatRupiah(metrics.committed_amount)} />
    </div>
  );
}
