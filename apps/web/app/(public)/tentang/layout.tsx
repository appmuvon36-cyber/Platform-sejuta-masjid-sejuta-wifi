import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tentang Kami',
  description: 'Mengenal Team Official Sejuta Masjid Sejuta Wifi dan misi menghadirkan internet sehat untuk masjid dan keluarga Indonesia.',
  alternates: { canonical: '/tentang' },
  openGraph: { url: '/tentang', title: 'Tentang Kami', description: 'Mengenal Team Official Sejuta Masjid Sejuta Wifi dan misi menghadirkan internet sehat untuk masjid dan keluarga Indonesia.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
