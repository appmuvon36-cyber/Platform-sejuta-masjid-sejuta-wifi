import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import { AppProviders } from '@/components/AppProviders';
import { siteOrigin } from '@/lib/security/siteOrigin';
import {
  DEFAULT_OG_IMAGE,
  ORGANIZATION_LOGO,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  absoluteUrl,
  jsonLd,
} from '@/lib/seo/site';


// The per-request CSP nonce (middleware.ts) requires dynamic rendering.
export const dynamic = 'force-dynamic';

const metadata: Metadata = {
  title: { default: `${SITE_NAME} — Gotong Royong WiFi Masjid`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: 'Team Official Sejuta Masjid Sejuta Wifi' }],
  creator: 'Team Official Sejuta Masjid Sejuta Wifi',
  publisher: SITE_NAME,
  category: 'community',
  formatDetection: { telephone: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SejutaWiFi',
  },
  icons: {
    icon: [{ url: '/favicon.ico', sizes: '48x48' }, { url: '/pwa-192x192.png', type: 'image/png', sizes: '192x192' }],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [{ ...DEFAULT_OG_IMAGE, alt: SITE_NAME }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
};

export function generateMetadata(): Metadata {
  const origin = siteOrigin();
  if (!origin) return metadata;
  return { ...metadata, metadataBase: origin, openGraph: { ...metadata.openGraph, url: '/' } };
}

/** Organization and WebSite structured data, on every page of the official origin. */
function SiteStructuredData() {
  const home = absoluteUrl('/');
  if (!home) return null;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${home}#organization`,
        name: SITE_NAME,
        alternateName: 'Sejuta Masjid Sejuta WiFi',
        url: home,
        logo: absoluteUrl(ORGANIZATION_LOGO),
        slogan: 'Dari Umat, Untuk Umat',
        description: SITE_DESCRIPTION,
        areaServed: { '@type': 'Country', name: 'Indonesia' },
      },
      {
        '@type': 'WebSite',
        '@id': `${home}#website`,
        name: SITE_NAME,
        url: home,
        inLanguage: 'id-ID',
        publisher: { '@id': `${home}#organization` },
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

/**
 * Chrome, Edge and Samsung Internet fire `beforeinstallprompt` once, often
 * before the app's script chunks have run. This inline listener keeps that
 * event on `window` so the install buttons (packages/ui/usePWAInstall.ts) can
 * open the browser's install dialog whenever they mount.
 */
const CAPTURE_INSTALL_PROMPT =
  "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__smswInstallPrompt=e;});";

export const viewport: Viewport = {
  themeColor: '#102F60',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="id"
      style={{
        '--font-plus-jakarta': '"Plus Jakarta Sans", Inter, ui-sans-serif, system-ui, sans-serif',
        '--font-jetbrains-mono': '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      } as React.CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: CAPTURE_INSTALL_PROMPT }} />
      </head>
      <body className="min-h-screen antialiased selection:bg-[#1769C2]/20" suppressHydrationWarning>
        <SiteStructuredData />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
