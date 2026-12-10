import { postHref } from '@/lib/api/contentLabels';
import { PROGRAM_ARTICLES } from '@/lib/content/programArticles';
import { readPublishedPosts } from '@/lib/content/serverApi';
import { PUBLIC_PAGES } from '@/lib/seo/publicPages';
import { SITE_DESCRIPTION, SITE_NAME, absoluteUrl } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

/**
 * llms.txt (https://llmstxt.org): a plain-language map of the public site for
 * AI answer engines, built from the same pages and articles the site serves.
 */
export async function GET(request: Request): Promise<Response> {
  const link = (path: string) => absoluteUrl(path) ?? new URL(path, request.url).toString();
  const articles = await readPublishedPosts('article');
  const databaseSlugs = new Set(articles.map((p) => p.slug));
  const allArticles = [...articles, ...PROGRAM_ARTICLES.filter((p) => !databaseSlugs.has(p.slug))];

  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    'Cara kerja singkat: warga di sekitar masjid mengisi formulir minat berlangganan WiFi rumah berbayar sesuai paket yang dipilih. ' +
      'Tidak ada transaksi pembayaran di dalam platform; Team Official Sejuta Masjid Sejuta Wifi menghubungi warga di luar platform. ' +
      'Saat minimal 20 rumah tangga terverifikasi pada satu kampanye, masjid berpeluang menerima Free WiFi selama 12 bulan.',
    '',
    '## Halaman Utama',
    ...PUBLIC_PAGES.map((page) => `- [${page.title}](${link(page.path)})`),
    '',
    '## Artikel',
    ...allArticles.map((post) => `- [${post.title}](${link(postHref(post.kind, post.slug))}): ${post.excerpt}`),
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
