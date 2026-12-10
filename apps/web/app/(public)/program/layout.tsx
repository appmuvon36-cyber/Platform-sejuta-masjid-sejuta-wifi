import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tentang Program Sejuta Masjid, Sejuta WiFi',
  description: 'Program gotong royong digital umat: 20 rumah tangga berlangganan WiFi berbayar membuka peluang Free WiFi masjid selama 12 bulan, tanpa transaksi di platform.',
  alternates: { canonical: '/program' },
  openGraph: { url: '/program', title: 'Tentang Program Sejuta Masjid, Sejuta WiFi', description: 'Program gotong royong digital umat: 20 rumah tangga berlangganan WiFi berbayar membuka peluang Free WiFi masjid selama 12 bulan, tanpa transaksi di platform.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
