'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { RegionMetricsTable } from '@/components/geo/RegionMetricsTable';
import { downloadRegionMetricsCsv, useGeoRegions } from '@/components/geo/regionMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { secondaryButton, Stat } from '@/components/portal/Controls';
import { useResource } from '@/lib/api/useResource';
import { getPlatformStats } from '@sejuta/api-client';
import { FileSpreadsheet, Printer } from 'lucide-react';

const nf = new Intl.NumberFormat('id-ID');

/** National program figures (GET /public/platform) and per-region readiness (GET /admin/geo/regions). */
export default function AdminReportsPage() {
  const stats = useResource((signal) => getPlatformStats(signal), []);
  const regions = useGeoRegions();
  const rows = regions.data ?? [];

  return (
    <AdminShell title="Laporan & Analitik" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">Laporan Program Nasional</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Data agregat non-PII, dihitung langsung dari basis data platform per{' '}
              {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}.
            </p>
          </div>
          <div className="flex gap-2 print:hidden">
            <button type="button" onClick={() => window.print()} disabled={!stats.data} className={secondaryButton}>
              <Printer className="w-4 h-4" />
              Cetak
            </button>
            <button type="button" onClick={() => downloadRegionMetricsCsv(rows)} disabled={rows.length === 0} className={secondaryButton}>
              <FileSpreadsheet className="w-4 h-4" />
              Unduh CSV Wilayah
            </button>
          </div>
        </div>

        {stats.error ? (
          <ApiErrorPanel error={stats.error} onRetry={stats.reload} />
        ) : !stats.data ? (
          <LoadingPanel label="Memuat ringkasan program..." />
        ) : (
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Masjid Terverifikasi" value={nf.format(stats.data.verified_mosques)} tone="green" />
            <Stat label="Kampanye Terbuka" value={nf.format(stats.data.open_campaigns)} tone="amber" />
            <Stat label="Target Tercapai" value={nf.format(stats.data.campaigns_target_reached)} />
            <Stat label="Minat Valid" value={nf.format(stats.data.valid_interests)} />
            <Stat label="Layanan WiFi Aktif" value={nf.format(stats.data.active_services)} tone="green" />
          </section>
        )}

        <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Kesiapan per Wilayah</h2>
        {regions.error ? (
          <ApiErrorPanel error={regions.error} onRetry={regions.reload} />
        ) : regions.loading && !regions.data ? (
          <LoadingPanel label="Menyusun metrik wilayah..." />
        ) : rows.length === 0 ? (
          <EmptyPanel title="Belum ada wilayah operasional" />
        ) : (
          <RegionMetricsTable rows={rows} />
        )}
      </div>
    </AdminShell>
  );
}
