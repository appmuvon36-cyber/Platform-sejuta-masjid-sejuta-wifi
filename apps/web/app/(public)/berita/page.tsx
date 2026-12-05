'use client';

import { PostListing } from '@/components/content/PostListing';
import { PublicShell } from '@/components/portal/PublicShell';

export default function BeritaPage() {
  return (
    <PublicShell title="Berita & Kegiatan" showBack>
      <PostListing
        kind="news"
        badge="Berita Resmi Program"
        title="Berita & Kegiatan"
        description="Informasi resmi peluncuran program, aktivitas literasi digital masjid, dan edukasi internet sehat."
        searchPlaceholder="Cari berita program dan kegiatan masjid..."
      />
    </PublicShell>
  );
}
