'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { ProvinceMetricsTable } from '@/components/geo/ProvinceMetricsTable';
import { byPriority, collectionPct, geoTotals, remainingInterests, useGeoProvinces } from '@/components/geo/provinceMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat } from '@/components/portal/Controls';
import { ChevronRight, Map, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

const nf = new Intl.NumberFormat('id-ID');

export default function GeoDashboardPage() {
  const provinces = useGeoProvinces();
  const rows = provinces.data ?? [];
  const totals = geoTotals(rows);
  const top = [...rows].sort(byPriority).slice(0, 4);

  return (
    <GeoShell title="Geo & Network" showBack backHref="/">
      <div className="space-y-5">
        <section className="space-y-1">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">Ringkasan Provinsi</h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Kesiapan masjid, kampanye, dan minat warga per provinsi, berdasarkan alamat masjid.
          </p>
        </section>

        {provinces.error ? (
          <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} />
        ) : provinces.loading && !provinces.data ? (
          <LoadingPanel label="Memuat metrik provinsi..." />
        ) : rows.length === 0 ? (
          <EmptyPanel title="Belum ada masjid terdaftar">
            Provinsi tampil di sini setelah ada masjid yang mendaftar dengan alamatnya.
          </EmptyPanel>
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="Provinsi" value={nf.format(totals.provinces)} />
              <Stat label="Masjid Terverifikasi" value={nf.format(totals.mosques_verified)} tone="green" />
              <Stat label="Kampanye Menghimpun Minat" value={nf.format(totals.campaigns_collecting)} tone="amber" />
              <Stat label="Layanan Aktif" value={nf.format(totals.campaigns_active)} tone="green" />
              <Stat label="Masjid Siap Tanpa Kampanye" value={nf.format(totals.mosques_without_campaign)} />
              <Stat label="Kampanye Proses ISP" value={nf.format(totals.campaigns_in_progress)} />
              <Stat
                label="Minat Kampanye Terbuka"
                value={`${nf.format(totals.collected_interests)} / ${nf.format(totals.target_interests)}`}
              />
              <Stat label="Total Minat Valid" value={nf.format(totals.valid_interests)} />
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Prioritas Teratas</h2>
                <Link href="/geo/priorities" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
                  Semua Prioritas →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {top.map((reg) => (
                  <Link
                    key={reg.code}
                    href={`/geo/provinces/${reg.code}`}
                    className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{reg.name}</p>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                        {nf.format(reg.mosques_without_campaign)} masjid siap • sisa {nf.format(remainingInterests(reg))} minat •{' '}
                        {collectionPct(reg)}% target
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
                  </Link>
                ))}
              </div>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Semua Provinsi</h2>
              <ProvinceMetricsTable rows={rows} hrefBase="/geo/provinces" />
            </section>
          </>
        )}

        <Link
          href="/geo/map"
          className="w-full min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] flex items-center justify-between text-xs sm:text-sm font-extrabold text-[#102F60] dark:text-white hover:border-[#15803D]"
        >
          <span className="inline-flex items-center gap-2">
            <Map className="w-4 h-4 text-[#15803D]" />
            Peta Sebaran Masjid Terverifikasi
          </span>
          <ChevronRight className="w-4 h-4" />
        </Link>

        <p className="flex items-start gap-2 text-[11px] text-[#5B6474] dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0" />
          Seluruh angka adalah agregat. Data pribadi rumah tangga hanya dikelola tim resmi platform dan tidak ditampilkan di portal ini.
        </p>
      </div>
    </GeoShell>
  );
}
