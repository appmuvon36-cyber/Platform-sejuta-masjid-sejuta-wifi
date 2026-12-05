'use client';

import { PostDetailView } from '@/components/content/PostDetailView';
import { PublicShell } from '@/components/portal/PublicShell';
import { use } from 'react';

export default function ArtikelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <PublicShell title="Artikel" showBack backHref="/artikel">
      <PostDetailView slug={slug} kind="article" />
    </PublicShell>
  );
}
