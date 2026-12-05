'use client';

import { PublicMosqueMap } from '@/components/maps/PublicMosqueMap';
import { ApiErrorPanel, LoadingPanel, LoadMoreButton } from '@/components/portal/ApiStates';
import { PublicShell } from '@/components/portal/PublicShell';
import { usePagedList } from '@/lib/api/usePagedList';
import { listPublicMosques } from '@sejuta/api-client';
import { List, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export default function PetaMasjidPage() {
  const mosques = usePagedList((cursor, signal) => listPublicMosques({ cursor, limit: 100 }, signal), []);

  return (
    <PublicShell title="Peta Masjid" showBack backHref="/direktori">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Peta Masjid</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Sebaran lokasi masjid & kampanye program di sekitar Anda.
            </p>
          </div>
          <Link
            href="/direktori"
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <List className="w-4 h-4" />
            Tampilan Daftar
          </Link>
        </div>

        {mosques.error ? (
          <ApiErrorPanel error={mosques.error} />
        ) : mosques.loading && mosques.items.length === 0 ? (
          <LoadingPanel label="Memuat peta masjid..." />
        ) : (
          <PublicMosqueMap key={mosques.items.length} mosques={mosques.items} heightClass="h-[420px] md:h-[520px]" />
        )}
        {mosques.hasMore && <LoadMoreButton onClick={mosques.loadMore} loading={mosques.loading} />}

        <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <span>
            Peta hanya menampilkan titik lokasi masjid yang telah diverifikasi dan disetujui. Alamat rumah tangga pemohon tidak pernah ditampilkan pada peta publik.
          </span>
        </div>
      </div>
    </PublicShell>
  );
}
