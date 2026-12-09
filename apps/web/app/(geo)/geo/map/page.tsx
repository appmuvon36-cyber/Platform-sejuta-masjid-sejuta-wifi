'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { PublicMosqueMap } from '@/components/maps/PublicMosqueMap';
import { ApiErrorPanel, LoadingPanel, LoadMoreButton } from '@/components/portal/ApiStates';
import { usePagedList } from '@/lib/api/usePagedList';
import { listPublicMosques } from '@sejuta/api-client';
import { ShieldCheck } from 'lucide-react';

export default function GeoMapPage() {
  const mosques = usePagedList((cursor, signal) => listPublicMosques({ cursor, limit: 100 }, signal), []);

  return (
    <GeoShell title="Peta Masjid" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">Peta Sebaran Masjid</h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Titik lokasi masjid terverifikasi beserta kampanye program yang sedang berjalan.
          </p>
        </div>

        {mosques.error ? (
          <ApiErrorPanel error={mosques.error} />
        ) : mosques.loading && mosques.items.length === 0 ? (
          <LoadingPanel label="Memuat peta masjid..." />
        ) : (
          <PublicMosqueMap key={mosques.items.length} mosques={mosques.items} heightClass="h-[420px] md:h-[560px]" />
        )}
        {mosques.hasMore && <LoadMoreButton onClick={mosques.loadMore} loading={mosques.loading} />}

        <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <span>Peta hanya memuat lokasi masjid terverifikasi. Alamat rumah tangga tidak pernah ditampilkan.</span>
        </div>
      </div>
    </GeoShell>
  );
}
