'use client';

import { useResource } from '@/lib/api/useResource';
import { listGeoRegionMetrics, type GeoRegionMetrics } from '@sejuta/api-client';

/** Readiness metrics of the published regions the signed-in operator may read. */
export function useGeoRegions() {
  return useResource((signal) => listGeoRegionMetrics(signal), []);
}

export type GeoTotals = Omit<GeoRegionMetrics, 'id' | 'code' | 'name'> & { regions: number };

export function geoTotals(rows: GeoRegionMetrics[]): GeoTotals {
  const totals: GeoTotals = {
    regions: rows.length,
    area_count: 0,
    mosques_total: 0,
    mosques_verified: 0,
    mosques_without_campaign: 0,
    campaigns_collecting: 0,
    campaigns_in_progress: 0,
    campaigns_active: 0,
    target_interests: 0,
    collected_interests: 0,
    valid_interests: 0,
  };
  for (const row of rows) {
    totals.area_count += row.area_count;
    totals.mosques_total += row.mosques_total;
    totals.mosques_verified += row.mosques_verified;
    totals.mosques_without_campaign += row.mosques_without_campaign;
    totals.campaigns_collecting += row.campaigns_collecting;
    totals.campaigns_in_progress += row.campaigns_in_progress;
    totals.campaigns_active += row.campaigns_active;
    totals.target_interests += row.target_interests;
    totals.collected_interests += row.collected_interests;
    totals.valid_interests += row.valid_interests;
  }
  return totals;
}

/** Share of the open campaigns' interest target already collected (0–100). */
export function collectionPct(row: Pick<GeoRegionMetrics, 'target_interests' | 'collected_interests'>): number {
  if (row.target_interests <= 0) return 0;
  return Math.min(100, Math.round((row.collected_interests / row.target_interests) * 100));
}

/** Interests still needed to reach the targets of the open campaigns. */
export function remainingInterests(row: GeoRegionMetrics): number {
  return Math.max(0, row.target_interests - row.collected_interests);
}

/**
 * Expansion priority: regions with verified mosques that have no campaign yet
 * come first (ready to start), then those with the most interests still needed.
 */
export function byPriority(a: GeoRegionMetrics, b: GeoRegionMetrics): number {
  return (
    b.mosques_without_campaign - a.mosques_without_campaign ||
    remainingInterests(b) - remainingInterests(a) ||
    a.name.localeCompare(b.name, 'id')
  );
}

const CSV_COLUMNS: [keyof GeoRegionMetrics, string][] = [
  ['code', 'kode_wilayah'],
  ['name', 'nama_wilayah'],
  ['area_count', 'jumlah_cakupan_area'],
  ['mosques_total', 'masjid_terdaftar'],
  ['mosques_verified', 'masjid_terverifikasi'],
  ['mosques_without_campaign', 'masjid_terverifikasi_tanpa_kampanye'],
  ['campaigns_collecting', 'kampanye_menghimpun_minat'],
  ['campaigns_in_progress', 'kampanye_proses_isp'],
  ['campaigns_active', 'kampanye_layanan_aktif'],
  ['target_interests', 'target_minat_kampanye_terbuka'],
  ['collected_interests', 'minat_terkumpul_kampanye_terbuka'],
  ['valid_interests', 'total_minat_valid'],
];

/** Aggregate (non-PII) CSV of the region metrics, for download. */
export function regionMetricsCsv(rows: GeoRegionMetrics[]): string {
  const escape = (value: string | number) => {
    const text = String(value);
    // Neutralise spreadsheet formulas and quote every field.
    const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [CSV_COLUMNS.map(([, header]) => header).join(',')];
  for (const row of rows) lines.push(CSV_COLUMNS.map(([key]) => escape(row[key])).join(','));
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadRegionMetricsCsv(rows: GeoRegionMetrics[]): void {
  const blob = new Blob([`﻿${regionMetricsCsv(rows)}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `metrik-wilayah-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
