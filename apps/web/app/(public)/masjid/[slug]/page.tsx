import { MosqueProfileView } from '@/components/mosque/MosqueProfileView';
import { areaLabel } from '@/lib/api/labels';
import { readPublicMosque, type ServerRead } from '@/lib/content/serverApi';
import { DEFAULT_OG_IMAGE, absoluteUrl, jsonLd } from '@/lib/seo/site';
import type { MosqueDetail } from '@sejuta/api-client';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

type Props = { params: Promise<{ slug: string }> };

const SLUG = /^([0-9a-fA-F-]{36}|[a-z0-9]+(-[a-z0-9]+)*)$/;

const loadMosque = cache(async (slug: string): Promise<ServerRead<MosqueDetail>> => {
  if (!SLUG.test(slug) || slug.length > 140) return { status: 'missing' };
  return readPublicMosque(slug);
});

function describe(mosque: MosqueDetail): string {
  const place = areaLabel(mosque.area, 'district');
  const lead = mosque.description?.trim() || `Profil ${mosque.name}${place ? ` di ${place}` : ''}.`;
  const open = mosque.campaigns.some((c) => c.accepting_interest);
  const tail = open
    ? ' Dukung kampanye WiFi masjid ini dengan mendaftarkan minat WiFi rumah.'
    : ' Peserta program Sejuta Masjid, Sejuta WiFi.';
  return `${lead}${tail}`.slice(0, 300);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const read = await loadMosque(slug);
  const path = `/masjid/${slug}`;
  if (read.status !== 'ok') {
    return {
      title: 'Profil Masjid',
      alternates: { canonical: path },
      ...(read.status === 'missing' ? { robots: { index: false, follow: true } } : {}),
    };
  }
  const mosque = read.data;
  const city = mosque.area.city_name;
  const title = city ? `${mosque.name}, ${city}` : mosque.name;
  const description = describe(mosque);
  return {
    title,
    description,
    alternates: { canonical: `/masjid/${mosque.slug}` },
    openGraph: { type: 'website', url: `/masjid/${mosque.slug}`, title, description, images: [{ ...DEFAULT_OG_IMAGE, alt: mosque.name }] },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

function MosqueStructuredData({ mosque }: { mosque: MosqueDetail }) {
  const url = absoluteUrl(`/masjid/${mosque.slug}`);
  const home = absoluteUrl('/');
  if (!url || !home) return null;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Mosque',
        '@id': `${url}#mosque`,
        name: mosque.name,
        url,
        description: describe(mosque),
        address: {
          '@type': 'PostalAddress',
          ...(mosque.address_line ? { streetAddress: mosque.address_line } : {}),
          ...(mosque.area.city_name ? { addressLocality: mosque.area.city_name } : {}),
          ...(mosque.area.province_name ? { addressRegion: mosque.area.province_name } : {}),
          addressCountry: 'ID',
        },
        ...(mosque.location
          ? { geo: { '@type': 'GeoCoordinates', latitude: mosque.location.latitude, longitude: mosque.location.longitude } }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: home },
          { '@type': 'ListItem', position: 2, name: 'Direktori Masjid', item: absoluteUrl('/direktori') },
          { '@type': 'ListItem', position: 3, name: mosque.name, item: url },
        ],
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

export default async function MosqueDetailPage({ params }: Props) {
  const { slug } = await params;
  const read = await loadMosque(slug);
  if (read.status === 'missing') notFound();
  const mosque = read.status === 'ok' ? read.data : undefined;
  return (
    <>
      {mosque && <MosqueStructuredData mosque={mosque} />}
      <MosqueProfileView slug={slug} initial={mosque} />
    </>
  );
}
