'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function MosqueNotificationsPage() {
  return (
    <MosqueShell title="Notifikasi" showBack>
      <div className="max-w-2xl">
        <NotificationCenter categories={['support', 'system', 'account']} loginHref="/mosque/login" />
      </div>
    </MosqueShell>
  );
}
