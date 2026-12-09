'use client';

import { PortalSplashScreen } from '@sejuta/ui/SplashScreen';
import { ShieldCheck } from 'lucide-react';

export default function AdminSplashPage() {
  return (
    <PortalSplashScreen
      badgeLabel="Platform Control Plane"
      portalTitle="Team Official Sejuta Masjid Sejuta Wifi"
      portalSubtitle="Pusat kendali seluruh platform Sejuta Masjid, Sejuta WiFi: pengguna, organisasi, orkestrasi ISP, keuangan, dan audit kepatuhan."
      ctaHref="/admin/login"
      ctaLabel="Masuk ke Control Plane"
      secondaryHref="/admin/dashboard"
      secondaryLabel="Buka Control Plane Dashboard"
      icon={ShieldCheck}
    />
  );
}
