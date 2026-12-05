'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function GeoNotificationsPage() {
  return (
    <GeoShell title="Notifikasi" showBack backHref="/geo/dashboard">
      <div className="max-w-2xl mx-auto">
        <NotificationCenter categories={['system', 'account']} loginHref="/geo/login" />
      </div>
    </GeoShell>
  );
}
