'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function FinanceLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="finance"
        title="Masuk ke Finance Management"
        subtitle="Kelola keuangan, pembayaran, dan rekonsiliasi program."
      />
    </Suspense>
  );
}
