import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Direktori Masjid Peserta Program',
  description: 'Cari masjid peserta program Sejuta Masjid, Sejuta WiFi berdasarkan provinsi dan kota di seluruh Indonesia.',
  alternates: { canonical: '/direktori' },
  openGraph: { url: '/direktori', title: 'Direktori Masjid Peserta Program', description: 'Cari masjid peserta program Sejuta Masjid, Sejuta WiFi berdasarkan provinsi dan kota di seluruh Indonesia.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
