'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function IspLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="isp"
        title="Masuk ke ISP Partner"
        subtitle="Kelola layanan, penugasan, dan aktivitas instalasi program Sejuta Masjid, Sejuta WiFi."
        registerLink={{ href: "/partner/register", label: "Daftar sebagai Mitra ISP" }}
      />
    </Suspense>
  );
}
