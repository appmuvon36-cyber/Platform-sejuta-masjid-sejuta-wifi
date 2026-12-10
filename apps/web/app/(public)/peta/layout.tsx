import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Peta Masjid Peserta Program',
  description: 'Peta interaktif masjid peserta program Sejuta Masjid, Sejuta WiFi di seluruh Indonesia.',
  alternates: { canonical: '/peta' },
  openGraph: { url: '/peta', title: 'Peta Masjid Peserta Program', description: 'Peta interaktif masjid peserta program Sejuta Masjid, Sejuta WiFi di seluruh Indonesia.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
