'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function SponsorNotificationsPage() {
  return (
    <SponsorShell title="Notifikasi" showBack backHref="/sponsor/dashboard">
      <div className="max-w-2xl mx-auto">
        <NotificationCenter categories={['sponsorship', 'advertising', 'finance', 'support', 'account']} loginHref="/sponsor/login" />
      </div>
    </SponsorShell>
  );
}
