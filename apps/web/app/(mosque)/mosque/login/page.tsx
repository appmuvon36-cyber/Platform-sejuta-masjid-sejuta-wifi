'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function MosqueLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="mosque"
        title="Masuk ke Mosque Management"
        subtitle="Kelola data masjid, kampanye target 20 rumah tangga, dan status layanan WiFi Anda."
        registerLink={{ href: "/mosque/register", label: "Daftar Pengurus Masjid Baru" }}
      />
    </Suspense>
  );
}
