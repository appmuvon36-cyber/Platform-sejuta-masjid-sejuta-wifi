'use client';

import { PortalSplashScreen } from '@/packages/ui/SplashScreen';
import { Bell } from 'lucide-react';

export default function SupportSplashPage() {
  return (
    <PortalSplashScreen
      badgeLabel="Notification & Help Center"
      portalTitle="Notification & Support"
      portalSubtitle="Pusat notifikasi real-time, pelacakan tiket bantuan, live chat dukungan, FAQ, dan pemantauan status layanan platform."
      ctaHref="/support/login"
      ctaLabel="Masuk ke Notification & Support"
      secondaryHref="/support/dashboard"
      secondaryLabel="Buka Dashboard Support"
      icon={Bell}
    />
  );
}
