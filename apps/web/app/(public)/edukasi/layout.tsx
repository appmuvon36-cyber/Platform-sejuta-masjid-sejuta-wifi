import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Edukasi & Panduan Internet Sehat',
  description: 'Panduan dan materi edukasi internet sehat untuk pengurus masjid, jamaah, dan keluarga.',
  alternates: { canonical: '/edukasi' },
  openGraph: { url: '/edukasi', title: 'Edukasi & Panduan Internet Sehat', description: 'Panduan dan materi edukasi internet sehat untuk pengurus masjid, jamaah, dan keluarga.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
