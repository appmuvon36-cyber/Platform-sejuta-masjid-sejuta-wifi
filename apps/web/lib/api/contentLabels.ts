import type { ArticleTopic, PostCategory, PostKind } from '@sejuta/api-client';

export const POST_CATEGORY_LABELS: Record<PostCategory, string> = {
  program: 'Program WiFi',
  ramadan: 'Ramadhan & Tadarusan',
  mosque: 'Manfaat Masjid',
  community: 'Komunitas',
  technology: 'Teknologi & Internet Sehat',
  announcement: 'Pengumuman',
};

export const POST_KIND_LABELS: Record<PostKind, string> = { news: 'Berita', article: 'Artikel' };

export const HELP_TOPIC_LABELS: Record<ArticleTopic, string> = {
  program: 'Program',
  household: 'Rumah Tangga',
  mosque: 'Masjid',
  isp: 'Mitra ISP',
  sponsor: 'Sponsor',
  account: 'Akun',
  privacy: 'Privasi',
  technical: 'Teknis',
  maintenance: 'Pemeliharaan',
};

/** Base path of the public page for a post. */
export function postHref(kind: PostKind, slug: string): string {
  return kind === 'news' ? `/berita/${slug}` : `/artikel/${slug}`;
}
