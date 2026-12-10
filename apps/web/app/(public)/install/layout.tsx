import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pasang Aplikasi',
  description: 'Pasang aplikasi Sejuta Masjid, Sejuta WiFi di ponsel atau komputer Anda.',
  alternates: { canonical: '/install' },
  openGraph: { url: '/install', title: 'Pasang Aplikasi', description: 'Pasang aplikasi Sejuta Masjid, Sejuta WiFi di ponsel atau komputer Anda.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
