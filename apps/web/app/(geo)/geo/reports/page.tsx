'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { ProvinceMetricsTable } from '@/components/geo/ProvinceMetricsTable';
import { downloadProvinceMetricsCsv, geoTotals, useGeoProvinces } from '@/components/geo/provinceMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { secondaryButton, Stat } from '@/components/portal/Controls';
import { FileSpreadsheet, Printer } from 'lucide-react';

const nf = new Intl.NumberFormat('id-ID');

export default function GeoReportsPage() {
  const provinces = useGeoProvinces();
  const rows = provinces.data ?? [];
  const totals = geoTotals(rows);

  return (
    <GeoShell title="Laporan & Insight" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">Laporan Kesiapan per Provinsi</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Data agregat non-PII per provinsi, dihitung langsung dari basis data platform per{' '}
              {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}.
            </p>
          </div>
          <div className="flex gap-2 print:hidden">
            <button type="button" onClick={() => window.print()} disabled={rows.length === 0} className={secondaryButton}>
              <Printer className="w-4 h-4" />
              Cetak
            </button>
            <button type="button" onClick={() => downloadProvinceMetricsCsv(rows)} disabled={rows.length === 0} className={secondaryButton}>
              <FileSpreadsheet className="w-4 h-4" />
              Unduh CSV
            </button>
          </div>
        </div>

        {provinces.error ? (
          <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} />
        ) : provinces.loading && !provinces.data ? (
          <LoadingPanel label="Menyusun laporan..." />
        ) : rows.length === 0 ? (
          <EmptyPanel title="Belum ada masjid terdaftar" />
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="Masjid Terverifikasi" value={nf.format(totals.mosques_verified)} tone="green" />
              <Stat label="Kampanye Menghimpun" value={nf.format(totals.campaigns_collecting)} tone="amber" />
              <Stat label="Proses ISP" value={nf.format(totals.campaigns_in_progress)} />
              <Stat label="Layanan Aktif" value={nf.format(totals.campaigns_active)} tone="green" />
            </section>
            <ProvinceMetricsTable rows={rows} />
          </>
        )}
      </div>
    </GeoShell>
  );
}
