import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Galeri Kegiatan Masjid',
  description: 'Dokumentasi kegiatan masjid dan pemasangan WiFi program Sejuta Masjid, Sejuta WiFi.',
  alternates: { canonical: '/galeri' },
  openGraph: { url: '/galeri', title: 'Galeri Kegiatan Masjid', description: 'Dokumentasi kegiatan masjid dan pemasangan WiFi program Sejuta Masjid, Sejuta WiFi.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
