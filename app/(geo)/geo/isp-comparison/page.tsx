'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import type { GeoIspComparisonRow } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Info, Radio } from 'lucide-react';
import React, { useMemo, useState } from 'react';

export default function GeoIspComparisonPage() {
  const { geoRegions, geoIspComparisons } = useApp();
  const [regionId, setRegionId] = useState('reg-kota-bogor');
  const [serviceType, setServiceType] = useState<'Internet Rumah' | 'Internet Bisnis / Masjid' | 'FWA / Wireless'>(
    'Internet Rumah'
  );
  const [selectedRow, setSelectedRow] = useState<GeoIspComparisonRow | null>(null);

  const selectedRegion = geoRegions.find((r) => r.id === regionId) || geoRegions[0];

  const computedRows = useMemo(() => {
    const regionDelta =
      regionId === 'reg-kota-bogor'
        ? 0
        : regionId === 'reg-kab-bogor'
        ? -9
        : regionId === 'reg-kota-depok'
        ? 3
        : -12;
    const serviceCovDelta =
      serviceType === 'Internet Rumah'
        ? 0
        : serviceType === 'Internet Bisnis / Masjid'
        ? -6
        : 8;
    const installDelta =
      serviceType === 'FWA / Wireless' ? -3 : serviceType === 'Internet Bisnis / Masjid' ? 2 : 0;

    return geoIspComparisons
      .map((row, idx) => {
        const cov = Math.max(25, Math.min(98, row.coveragePct + regionDelta + serviceCovDelta));
        const days = Math.max(2, row.avgInstallDays + installDelta + (regionId === 'reg-kab-bogor' ? 2 : 0));
        const mosques = Math.max(
          1,
          Math.round(row.activeMosquesCount * (selectedRegion ? selectedRegion.mosqueCount / 42 : 1)) - idx
        );
        const speedRange =
          serviceType === 'Internet Bisnis / Masjid'
            ? '100-500 Mbps'
            : serviceType === 'FWA / Wireless'
            ? '20-75 Mbps'
            : row.speedRange;

        return {
          ...row,
          regionId,
          serviceType,
          coveragePct: cov,
          avgInstallDays: days,
          activeMosquesCount: mosques,
          speedRange,
        };
      })
      .sort((a, b) => b.coveragePct - a.coveragePct);
  }, [geoIspComparisons, regionId, serviceType, selectedRegion]);

  return (
    <GeoShell title="Perbandingan ISP" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Wilayah</label>
            <select
              value={regionId}
              onChange={(e) => setRegionId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold"
            >
              {geoRegions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Jenis Layanan</label>
            <select
              value={serviceType}
              onChange={(e) =>
                setServiceType(
                  e.target.value as 'Internet Rumah' | 'Internet Bisnis / Masjid' | 'FWA / Wireless'
                )
              }
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold"
            >
              <option value="Internet Rumah">Internet Rumah</option>
              <option value="Internet Bisnis / Masjid">Internet Bisnis / Masjid</option>
              <option value="FWA / Wireless">FWA / Wireless</option>
            </select>
          </div>
        </div>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <div className="grid grid-cols-12 px-4 py-3 bg-[#F5F7FA] dark:bg-[#0F1F3A] text-[11px] font-extrabold text-[#5B6474] dark:text-slate-300">
            <div className="col-span-5">ISP ({selectedRegion?.name})</div>
            <div className="col-span-3 text-right">Cakupan</div>
            <div className="col-span-4 text-right">Est. Kecepatan</div>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
            {computedRows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setSelectedRow(row)}
                className="w-full grid grid-cols-12 items-center px-4 py-3.5 text-left hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] transition text-xs"
              >
                <div className="col-span-5 flex items-center gap-2 font-extrabold text-[#102F60] dark:text-white">
                  <Radio className="w-4 h-4 text-[#1769C2] shrink-0" />
                  <span className="truncate">{row.ispName}</span>
                </div>
                <div className="col-span-3 text-right font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {row.coveragePct}%
                </div>
                <div className="col-span-4 text-right font-semibold text-[#5B6474] dark:text-slate-300 tabular-nums">
                  {row.speedRange}
                </div>
              </button>
            ))}
          </div>
        </section>

        <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-[11px] text-[#5B6474] dark:text-slate-300">
          <Info className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Cakupan jaringan bersifat indikatif tingkat kecamatan/kelurahan. Kelayakan pemasangan final pada alamat warga tetap dikonfirmasi melalui survei resmi mitra ISP terpilih.
          </p>
        </div>
      </div>

      <ModalCard
        open={selectedRow !== null}
        onClose={() => setSelectedRow(null)}
        title={selectedRow ? `Profil Cakupan: ${selectedRow.ispName}` : 'Profil ISP'}
        subtitle={`${selectedRegion?.name} • ${serviceType}`}
      >
        {selectedRow && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <p className="text-[#5B6474] dark:text-slate-400">Estimasi Kecepatan</p>
                <p className="font-extrabold mt-0.5">{selectedRow.speedRange}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <p className="text-[#5B6474] dark:text-slate-400">Rata-rata Instalasi</p>
                <p className="font-extrabold mt-0.5 tabular-nums">{selectedRow.avgInstallDays} Hari</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <p className="text-[#5B6474] dark:text-slate-400">Masjid Terhubung</p>
                <p className="font-extrabold mt-0.5 tabular-nums">{selectedRow.activeMosquesCount} Masjid</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
                <p className="text-[#5B6474] dark:text-slate-400">Cakupan Wilayah</p>
                <p className="font-extrabold mt-0.5 text-[#15803D] tabular-nums">{selectedRow.coveragePct}%</p>
              </div>
            </div>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-300">
              Estimasi cakupan merupakan data agregat jaringan (non-PII) dan diverifikasi oleh tim lapangan ISP sebelum aktivasi layanan.
            </p>
          </div>
        )}
      </ModalCard>
    </GeoShell>
  );
}
