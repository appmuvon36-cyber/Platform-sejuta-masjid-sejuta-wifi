'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { collectionPct, remainingInterests, useGeoRegions } from '@/components/geo/regionMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat } from '@/components/portal/Controls';
import { useParams } from 'next/navigation';

const nf = new Intl.NumberFormat('id-ID');

export default function GeoRegionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const regions = useGeoRegions();
  const region = regions.data?.find((r) => r.id === id);

  return (
    <GeoShell title="Detail Wilayah" showBack backHref="/geo/priorities">
      {regions.error ? (
        <ApiErrorPanel error={regions.error} onRetry={regions.reload} />
      ) : regions.loading && !regions.data ? (
        <LoadingPanel label="Memuat wilayah..." />
      ) : !region ? (
        <EmptyPanel title="Wilayah tidak ditemukan">
          Wilayah ini belum dipublikasikan atau berada di luar lingkup penugasan Anda.
        </EmptyPanel>
      ) : (
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">{region.name}</h1>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">
              {region.code} • {nf.format(region.area_count)} area cakupan
            </p>
          </div>

          <section className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Stat label="Masjid Terdaftar" value={nf.format(region.mosques_total)} />
            <Stat label="Masjid Terverifikasi" value={nf.format(region.mosques_verified)} tone="green" />
            <Stat label="Siap Tanpa Kampanye" value={nf.format(region.mosques_without_campaign)} tone="amber" />
            <Stat label="Kampanye Menghimpun Minat" value={nf.format(region.campaigns_collecting)} />
            <Stat label="Kampanye Proses ISP" value={nf.format(region.campaigns_in_progress)} />
            <Stat label="Layanan Aktif" value={nf.format(region.campaigns_active)} tone="green" />
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Minat Warga (Agregat)</h2>
            <div className="flex items-end justify-between gap-3 text-xs">
              <span className="text-[#5B6474] dark:text-slate-300">Terkumpul pada kampanye terbuka</span>
              <span className="font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {nf.format(region.collected_interests)} / {nf.format(region.target_interests)} ({collectionPct(region)}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E3A5F] overflow-hidden">
              <div className="h-full bg-[#15803D]" style={{ width: `${collectionPct(region)}%` }} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[#5B6474] dark:text-slate-400">Sisa minat dibutuhkan</dt>
                <dd className="font-extrabold text-[#102F60] dark:text-white tabular-nums">{nf.format(remainingInterests(region))}</dd>
              </div>
              <div>
                <dt className="text-[#5B6474] dark:text-slate-400">Total minat valid (semua kampanye berjalan)</dt>
                <dd className="font-extrabold text-[#102F60] dark:text-white tabular-nums">{nf.format(region.valid_interests)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </GeoShell>
  );
}
