'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ProvinceMetricsTable } from '@/components/geo/ProvinceMetricsTable';
import { downloadProvinceMetricsCsv, useGeoProvinces } from '@/components/geo/provinceMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { secondaryButton, Stat } from '@/components/portal/Controls';
import { useResource } from '@/lib/api/useResource';
import { getPlatformOverview } from '@sejuta/api-client';
import { FileSpreadsheet, Printer } from 'lucide-react';

const nf = new Intl.NumberFormat('id-ID');

/** National program figures (GET /admin/overview) and per-province readiness (GET /admin/geo/provinces). */
export default function AdminReportsPage() {
  const stats = useResource((signal) => getPlatformOverview(signal), []);
  const provinces = useGeoProvinces();
  const rows = provinces.data ?? [];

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
            <button type="button" onClick={() => downloadProvinceMetricsCsv(rows)} disabled={rows.length === 0} className={secondaryButton}>
              <FileSpreadsheet className="w-4 h-4" />
              Unduh CSV Provinsi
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

        <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Kesiapan per Provinsi</h2>
        {provinces.error ? (
          <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} />
        ) : provinces.loading && !provinces.data ? (
          <LoadingPanel label="Menyusun metrik provinsi..." />
        ) : rows.length === 0 ? (
          <EmptyPanel title="Belum ada masjid terdaftar" />
        ) : (
          <ProvinceMetricsTable rows={rows} />
        )}
      </div>
    </AdminShell>
  );
}
