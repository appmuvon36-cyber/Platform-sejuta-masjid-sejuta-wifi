'use client';

import { PortalSplashScreen } from '@/packages/ui/SplashScreen';
import { ShieldCheck } from 'lucide-react';

export default function AdminSplashPage() {
  return (
    <PortalSplashScreen
      badgeLabel="Platform Control Plane"
      portalTitle="Super Admin Control Plane"
      portalSubtitle="Pusat kendali seluruh platform Sejuta Masjid, Sejuta WiFi: pengguna, organisasi, orkestrasi ISP, keuangan, dan audit kepatuhan."
      ctaHref="/admin/login"
      ctaLabel="Masuk ke Control Plane"
      secondaryHref="/admin/dashboard"
      secondaryLabel="Buka Control Plane Dashboard"
      icon={ShieldCheck}
    />
  );
}
