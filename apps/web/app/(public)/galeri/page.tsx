'use client';

import { PublicGallery } from '@/components/content/PublicGallery';
import { PublicShell } from '@/components/portal/PublicShell';

export default function GaleriPage() {
  return (
    <PublicShell title="Galeri Kegiatan" showBack>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Galeri Kegiatan</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Dokumentasi sosialisasi program dan aktivitas jamaah di masjid peserta.
          </p>
        </div>
        <PublicGallery emptyTitle="Belum ada foto kegiatan yang diterbitkan." />
      </div>
    </PublicShell>
  );
}
