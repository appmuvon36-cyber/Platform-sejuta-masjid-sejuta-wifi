'use client';

import { PostDetailView } from '@/components/content/PostDetailView';
import { PublicShell } from '@/components/portal/PublicShell';
import { use } from 'react';

export default function BeritaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PublicShell title="Berita" showBack backHref="/berita">
      <PostDetailView slug={id} kind="news" />
    </PublicShell>
  );
}
