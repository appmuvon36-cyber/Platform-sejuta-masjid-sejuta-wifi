import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Artikel WiFi Masjid, Ramadhan & Tata Kelola DKM',
  description: 'Artikel tentang manfaat WiFi di masjid, kebersamaan Ramadhan dan tadarusan, tata kelola DKM, serta gerakan meramaikan masjid di era digital.',
  alternates: { canonical: '/artikel' },
  openGraph: { url: '/artikel', title: 'Artikel WiFi Masjid, Ramadhan & Tata Kelola DKM', description: 'Artikel tentang manfaat WiFi di masjid, kebersamaan Ramadhan dan tadarusan, tata kelola DKM, serta gerakan meramaikan masjid di era digital.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
