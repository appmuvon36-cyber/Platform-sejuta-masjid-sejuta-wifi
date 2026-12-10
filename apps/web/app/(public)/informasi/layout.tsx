import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pusat Informasi',
  description: 'Pusat informasi resmi program Sejuta Masjid, Sejuta WiFi.',
  alternates: { canonical: '/informasi' },
  openGraph: { url: '/informasi', title: 'Pusat Informasi', description: 'Pusat informasi resmi program Sejuta Masjid, Sejuta WiFi.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
