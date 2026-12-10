import { PostDetailView } from '@/components/content/PostDetailView';
import { PublicShell } from '@/components/portal/PublicShell';
import { PostStructuredData, postMetadata, resolvePost } from '@/lib/content/postPage';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return postMetadata(await resolvePost('news', id), 'news', id);
}

export default async function BeritaDetailPage({ params }: Props) {
  const { id } = await params;
  const resolved = await resolvePost('news', id);
  if (resolved.status === 'missing') notFound();
  const post = resolved.status === 'found' ? resolved.post : undefined;
  return (
    <PublicShell title="Berita" showBack backHref="/berita">
      {post && <PostStructuredData post={post} />}
      <PostDetailView slug={id} kind="news" initial={post} />
    </PublicShell>
  );
}
