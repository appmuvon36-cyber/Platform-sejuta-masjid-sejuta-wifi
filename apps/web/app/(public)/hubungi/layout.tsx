import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Hubungi Kami',
  description: 'Kontak dan bantuan resmi Team Official Sejuta Masjid Sejuta Wifi.',
  alternates: { canonical: '/hubungi' },
  openGraph: { url: '/hubungi', title: 'Hubungi Kami', description: 'Kontak dan bantuan resmi Team Official Sejuta Masjid Sejuta Wifi.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
