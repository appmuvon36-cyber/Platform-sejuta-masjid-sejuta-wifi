'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ProvinceMetricsTable } from '@/components/geo/ProvinceMetricsTable';
import { useGeoProvinces } from '@/components/geo/provinceMetrics';
import { PublicMosqueMap } from '@/components/maps/PublicMosqueMap';
import { ApiErrorPanel, EmptyPanel, LoadingPanel, LoadMoreButton } from '@/components/portal/ApiStates';
import { Tabs } from '@/components/portal/Controls';
import { usePagedList } from '@/lib/api/usePagedList';
import { listPublicMosques } from '@sejuta/api-client';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

type Tab = 'PETA' | 'PROVINSI';

export default function AdminGeoPage() {
  const [tab, setTab] = useState<Tab>('PETA');
  const mosques = usePagedList(
    (cursor, signal) => listPublicMosques({ cursor, limit: 100 }, signal),
    [],
  );
  const provinces = useGeoProvinces();

  return (
    <AdminShell title="Peta & Jaringan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { id: 'PETA', label: 'Peta Masjid' },
              { id: 'PROVINSI', label: 'Metrik Provinsi' },
            ]}
          />
          <Link
            href="/geo/dashboard"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            Buka Portal Geo &amp; Network
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {tab === 'PETA' && (
          <>
            {mosques.error ? (
              <ApiErrorPanel error={mosques.error} />
            ) : mosques.loading && mosques.items.length === 0 ? (
              <LoadingPanel label="Memuat peta masjid..." />
            ) : (
              <PublicMosqueMap key={mosques.items.length} mosques={mosques.items} heightClass="h-[420px]" />
            )}
            {mosques.hasMore && <LoadMoreButton onClick={mosques.loadMore} loading={mosques.loading} />}
          </>
        )}

        {tab === 'PROVINSI' &&
          (provinces.error ? (
            <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} />
          ) : provinces.loading && !provinces.data ? (
            <LoadingPanel label="Memuat metrik provinsi..." />
          ) : !provinces.data || provinces.data.length === 0 ? (
            <EmptyPanel title="Belum ada masjid terdaftar">
              Provinsi tampil di sini setelah ada masjid yang mendaftar dengan alamatnya.
            </EmptyPanel>
          ) : (
            <ProvinceMetricsTable rows={provinces.data} />
          ))}
      </div>
    </AdminShell>
  );
}
