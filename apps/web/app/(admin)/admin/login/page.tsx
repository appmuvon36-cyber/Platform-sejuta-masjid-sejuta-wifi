'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function AdminLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="admin"
        title="Masuk ke Control Plane"
        subtitle="Akses pusat kendali seluruh platform Sejuta Masjid, Sejuta WiFi."
      />
    </Suspense>
  );
}
