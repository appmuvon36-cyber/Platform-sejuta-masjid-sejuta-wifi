'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function SupportLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="support"
        title="Masuk ke Notification & Support"
        subtitle="Kelola notifikasi, dukungan, dan permintaan bantuan Anda."
      />
    </Suspense>
  );
}
