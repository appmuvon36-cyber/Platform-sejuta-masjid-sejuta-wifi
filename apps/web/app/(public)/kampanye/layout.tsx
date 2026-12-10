import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kampanye WiFi Masjid',
  description: 'Daftar kampanye masjid yang sedang mengumpulkan minat 20 rumah tangga untuk mengaktifkan Free WiFi masjid selama 12 bulan.',
  alternates: { canonical: '/kampanye' },
  openGraph: { url: '/kampanye', title: 'Kampanye WiFi Masjid', description: 'Daftar kampanye masjid yang sedang mengumpulkan minat 20 rumah tangga untuk mengaktifkan Free WiFi masjid selama 12 bulan.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
