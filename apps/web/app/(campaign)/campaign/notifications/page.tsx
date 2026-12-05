'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function CampaignNotificationsPage() {
  return (
    <CampaignShell title="Notifikasi" showBack backHref="/campaign/dashboard">
      <div className="max-w-2xl mx-auto">
        <NotificationCenter categories={['system', 'account']} loginHref="/campaign/login" />
      </div>
    </CampaignShell>
  );
}
