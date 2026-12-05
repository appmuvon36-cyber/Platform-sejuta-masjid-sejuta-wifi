'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function SponsorLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="sponsor"
        title="Masuk ke Sponsorship & CSR"
        subtitle="Kelola program dukungan, sponsor, dan CSR untuk masjid di Indonesia."
        registerLink={{ href: "/sponsor/register", label: "Daftar sebagai Sponsor/CSR" }}
      />
    </Suspense>
  );
}
