'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { collectionPct, remainingInterests, useGeoProvinces } from '@/components/geo/provinceMetrics';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat } from '@/components/portal/Controls';
import { useParams } from 'next/navigation';

const nf = new Intl.NumberFormat('id-ID');

export default function GeoProvinceDetailPage() {
  const { code } = useParams<{ code: string }>();
  const provinces = useGeoProvinces();
  const province = provinces.data?.find((p) => p.code === code);

  return (
    <GeoShell title="Detail Provinsi" showBack backHref="/geo/priorities">
      {provinces.error ? (
        <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} />
      ) : provinces.loading && !provinces.data ? (
        <LoadingPanel label="Memuat provinsi..." />
      ) : !province ? (
        <EmptyPanel title="Provinsi tidak ditemukan">
          Belum ada masjid terdaftar dengan alamat di provinsi ini.
        </EmptyPanel>
      ) : (
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">{province.name}</h1>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Kode provinsi {province.code}</p>
          </div>

          <section className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Stat label="Masjid Terdaftar" value={nf.format(province.mosques_total)} />
            <Stat label="Masjid Terverifikasi" value={nf.format(province.mosques_verified)} tone="green" />
            <Stat label="Siap Tanpa Kampanye" value={nf.format(province.mosques_without_campaign)} tone="amber" />
            <Stat label="Kampanye Menghimpun Minat" value={nf.format(province.campaigns_collecting)} />
            <Stat label="Kampanye Proses ISP" value={nf.format(province.campaigns_in_progress)} />
            <Stat label="Layanan Aktif" value={nf.format(province.campaigns_active)} tone="green" />
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Minat Warga (Agregat)</h2>
            <div className="flex items-end justify-between gap-3 text-xs">
              <span className="text-[#5B6474] dark:text-slate-300">Terkumpul pada kampanye terbuka</span>
              <span className="font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {nf.format(province.collected_interests)} / {nf.format(province.target_interests)} ({collectionPct(province)}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E3A5F] overflow-hidden">
              <div className="h-full bg-[#15803D]" style={{ width: `${collectionPct(province)}%` }} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[#5B6474] dark:text-slate-400">Sisa minat dibutuhkan</dt>
                <dd className="font-extrabold text-[#102F60] dark:text-white tabular-nums">{nf.format(remainingInterests(province))}</dd>
              </div>
              <div>
                <dt className="text-[#5B6474] dark:text-slate-400">Total minat valid (semua kampanye berjalan)</dt>
                <dd className="font-extrabold text-[#102F60] dark:text-white tabular-nums">{nf.format(province.valid_interests)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </GeoShell>
  );
}
