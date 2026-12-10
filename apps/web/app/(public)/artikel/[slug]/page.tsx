import { PostDetailView } from '@/components/content/PostDetailView';
import { PublicShell } from '@/components/portal/PublicShell';
import { PostStructuredData, postMetadata, resolvePost } from '@/lib/content/postPage';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return postMetadata(await resolvePost('article', slug), 'article', slug);
}

export default async function ArtikelDetailPage({ params }: Props) {
  const { slug } = await params;
  const resolved = await resolvePost('article', slug);
  if (resolved.status === 'missing') notFound();
  const post = resolved.status === 'found' ? resolved.post : undefined;
  return (
    <PublicShell title="Artikel" showBack backHref="/artikel">
      {post && <PostStructuredData post={post} />}
      <PostDetailView slug={slug} kind="article" initial={post} />
    </PublicShell>
  );
}
