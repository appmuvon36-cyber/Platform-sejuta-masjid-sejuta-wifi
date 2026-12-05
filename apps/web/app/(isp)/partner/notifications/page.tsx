'use client';

import { IspShell } from '@/components/isp/IspShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function PartnerNotificationsPage() {
  return (
    <IspShell title="Notifikasi" showBack backHref="/partner/dashboard">
      <div className="max-w-2xl mx-auto">
        <NotificationCenter categories={['finance', 'support', 'system', 'account']} loginHref="/partner/login" />
      </div>
    </IspShell>
  );
}
