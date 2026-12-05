'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function SupportNotificationsPage() {
  return (
    <SupportShell title="Notifikasi" showBack backHref="/support/dashboard">
      <div className="max-w-2xl mx-auto">
        <NotificationCenter categories={['support', 'system', 'account']} loginHref="/support/login" />
      </div>
    </SupportShell>
  );
}
