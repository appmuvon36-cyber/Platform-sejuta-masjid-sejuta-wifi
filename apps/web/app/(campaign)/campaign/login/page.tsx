'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function CampaignLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="campaign"
        title="Masuk ke Campaign Management"
        subtitle="Kelola kampanye program WiFi untuk masjid di wilayah Anda."
      />
    </Suspense>
  );
}
