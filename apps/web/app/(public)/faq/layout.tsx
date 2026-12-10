import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pertanyaan Umum (FAQ)',
  description: 'Jawaban resmi seputar mekanisme kampanye masjid, layanan internet rumah, target 20 rumah tangga, dan perlindungan data pribadi.',
  alternates: { canonical: '/faq' },
  openGraph: { url: '/faq', title: 'Pertanyaan Umum (FAQ)', description: 'Jawaban resmi seputar mekanisme kampanye masjid, layanan internet rumah, target 20 rumah tangga, dan perlindungan data pribadi.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
