'use client';

import { PortalSplashScreen } from '@/packages/ui/SplashScreen';
import { HandHeart } from 'lucide-react';

export default function SponsorSplashPage() {
  return (
    <PortalSplashScreen
      badgeLabel="Sponsor & CSR Portal"
      portalTitle="Sponsorship & CSR Management"
      portalSubtitle="Kelola program dukungan, alokasi masjid terverifikasi, pemantauan realisasi, dan pelaporan dampak sosial secara transparan."
      ctaHref="/sponsor/login"
      ctaLabel="Masuk ke Sponsorship & CSR"
      secondaryHref="/sponsor/dashboard"
      secondaryLabel="Buka Dashboard Sponsor"
      icon={HandHeart}
    />
  );
}
