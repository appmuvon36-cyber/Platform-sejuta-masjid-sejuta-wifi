import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProviders } from '@/components/AppProviders';
import { siteOrigin } from '@/lib/security/siteOrigin';


// The per-request CSP nonce (middleware.ts) requires dynamic rendering.
export const dynamic = 'force-dynamic';

const metadata: Metadata = {
  title: 'Sejuta Masjid, Sejuta WiFi',
  description:
    'Platform ekosistem internet komunitas berbasis gotong royong — Dari Umat, Untuk Umat.',
  applicationName: 'Sejuta Masjid, Sejuta WiFi',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SejutaWiFi',
  },
  icons: {
    icon: '/pwa-192x192.png',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Sejuta Masjid, Sejuta WiFi',
    description:
      'Platform ekosistem internet komunitas berbasis gotong royong — Dari Umat, Untuk Umat.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sejuta Masjid, Sejuta WiFi',
    description:
      'Platform ekosistem internet komunitas berbasis gotong royong — Dari Umat, Untuk Umat.',
  },
};

export function generateMetadata(): Metadata {
  const origin = siteOrigin();
  if (!origin) return metadata;
  return { ...metadata, metadataBase: origin, openGraph: { ...metadata.openGraph, url: '/' } };
}

export const viewport: Viewport = {
  themeColor: '#102F60',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      style={{
        '--font-plus-jakarta': '"Plus Jakarta Sans", Inter, ui-sans-serif, system-ui, sans-serif',
        '--font-jetbrains-mono': '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      } as React.CSSProperties}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased selection:bg-[#1769C2]/20" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
