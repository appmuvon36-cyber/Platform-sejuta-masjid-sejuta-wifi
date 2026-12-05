'use client';

import { PostListing } from '@/components/content/PostListing';
import { PublicShell } from '@/components/portal/PublicShell';

export default function ArtikelIndexPage() {
  return (
    <PublicShell title="Artikel Program" showBack>
      <PostListing
        kind="article"
        badge="Pustaka Artikel Program"
        title="Artikel & Wawasan Sejuta Masjid, Sejuta WiFi"
        description="Artikel tentang manfaat WiFi di masjid, kebersamaan Ramadhan dan tadarusan, tata kelola DKM, serta gerakan meramaikan masjid."
        searchPlaceholder="Cari artikel tentang WiFi masjid, Ramadhan, tadarusan..."
      />
    </PublicShell>
  );
}
