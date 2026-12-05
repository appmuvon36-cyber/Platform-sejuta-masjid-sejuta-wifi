'use client';

import { PortalLoginForm } from '@/components/auth/PortalLoginForm';
import { Suspense } from 'react';

export default function GeoLoginPage() {
  return (
    <Suspense>
      <PortalLoginForm
        portal="geo"
        title="Masuk ke Geo & Network Intelligence"
        subtitle="Akses peta, data wilayah, dan analisis cakupan jaringan."
      />
    </Suspense>
  );
}
