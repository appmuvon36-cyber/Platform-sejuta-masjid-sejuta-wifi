import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Sejuta Masjid, Sejuta WiFi',
    short_name: 'SejutaWiFi',
    description:
      'Platform ekosistem internet komunitas berbasis gotong royong — Dari Umat, Untuk Umat. Direktori masjid, kampanye minat 20 rumah tangga, dan portal pengelolaan masjid.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FFFFFF',
    theme_color: '#102F60',
    lang: 'id',
    categories: ['utilities', 'social', 'lifestyle'],
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Direktori Masjid',
        short_name: 'Direktori',
        url: '/direktori',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Daftar Minat WiFi',
        short_name: 'Daftar Minat',
        url: '/daftar-minat',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Pengelolaan Masjid',
        short_name: 'Masjid Admin',
        url: '/mosque/dashboard',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
