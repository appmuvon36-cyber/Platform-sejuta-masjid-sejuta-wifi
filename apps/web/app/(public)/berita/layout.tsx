import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Berita & Kegiatan Program',
  description: 'Informasi resmi peluncuran program, aktivitas literasi digital masjid, dan edukasi internet sehat.',
  alternates: { canonical: '/berita' },
  openGraph: { url: '/berita', title: 'Berita & Kegiatan Program', description: 'Informasi resmi peluncuran program, aktivitas literasi digital masjid, dan edukasi internet sehat.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
