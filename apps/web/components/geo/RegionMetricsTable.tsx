'use client';

import { collectionPct } from '@/components/geo/regionMetrics';
import type { GeoRegionMetrics } from '@sejuta/api-client';
import Link from 'next/link';

const nf = new Intl.NumberFormat('id-ID');

/** Aggregate readiness per region. Rows link to the region detail when `hrefBase` is set. */
export function RegionMetricsTable({ rows, hrefBase }: { rows: GeoRegionMetrics[]; hrefBase?: string }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-x-auto shadow-xs">
      <table className="w-full min-w-[720px] text-xs">
        <thead className="bg-[#F5F7FA] dark:bg-[#0F1F3A] text-[#5B6474] dark:text-slate-300">
          <tr>
            <th className="text-left font-bold p-3">Wilayah</th>
            <th className="text-right font-bold p-3">Masjid Terverifikasi</th>
            <th className="text-right font-bold p-3">Siap Tanpa Kampanye</th>
            <th className="text-right font-bold p-3">Kampanye Menghimpun</th>
            <th className="text-right font-bold p-3">Proses ISP</th>
            <th className="text-right font-bold p-3">Layanan Aktif</th>
            <th className="text-right font-bold p-3">Minat Terkumpul</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {rows.map((row) => (
            <tr key={row.id} className="text-[#172033] dark:text-slate-200">
              <td className="p-3">
                {hrefBase ? (
                  <Link href={`${hrefBase}/${row.id}`} className="font-bold text-[#102F60] dark:text-white hover:underline">
                    {row.name}
                  </Link>
                ) : (
                  <span className="font-bold text-[#102F60] dark:text-white">{row.name}</span>
                )}
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  {row.code} • {nf.format(row.area_count)} area
                </p>
              </td>
              <td className="p-3 text-right tabular-nums">
                {nf.format(row.mosques_verified)} / {nf.format(row.mosques_total)}
              </td>
              <td className="p-3 text-right tabular-nums">{nf.format(row.mosques_without_campaign)}</td>
              <td className="p-3 text-right tabular-nums">{nf.format(row.campaigns_collecting)}</td>
              <td className="p-3 text-right tabular-nums">{nf.format(row.campaigns_in_progress)}</td>
              <td className="p-3 text-right tabular-nums">{nf.format(row.campaigns_active)}</td>
              <td className="p-3 text-right tabular-nums">
                {nf.format(row.collected_interests)} / {nf.format(row.target_interests)}
                <span className="block text-[11px] text-[#15803D] dark:text-emerald-400 font-bold">
                  {collectionPct(row)}%
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
