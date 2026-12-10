import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Daftar Minat WiFi Rumah untuk Dukung Masjid',
  description: 'Isi formulir minat berlangganan WiFi rumah berbayar dan dukung masjid pilihan Anda mendapat Free WiFi 12 bulan. Tanpa pembayaran di platform.',
  alternates: { canonical: '/daftar-minat' },
  openGraph: { url: '/daftar-minat', title: 'Daftar Minat WiFi Rumah untuk Dukung Masjid', description: 'Isi formulir minat berlangganan WiFi rumah berbayar dan dukung masjid pilihan Anda mendapat Free WiFi 12 bulan. Tanpa pembayaran di platform.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
