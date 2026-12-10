import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cara Kerja Program WiFi Masjid',
  description: 'Langkah demi langkah: masjid membuka kampanye, warga mendaftarkan minat WiFi rumah, tim resmi memverifikasi, lalu WiFi masjid diaktifkan.',
  alternates: { canonical: '/cara-kerja' },
  openGraph: { url: '/cara-kerja', title: 'Cara Kerja Program WiFi Masjid', description: 'Langkah demi langkah: masjid membuka kampanye, warga mendaftarkan minat WiFi rumah, tim resmi memverifikasi, lalu WiFi masjid diaktifkan.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
