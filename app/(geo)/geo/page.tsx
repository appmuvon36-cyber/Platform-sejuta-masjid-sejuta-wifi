'use client';

import { PortalSplashScreen } from '@/packages/ui/SplashScreen';
import { MapPin } from 'lucide-react';

export default function GeoSplashPage() {
  return (
    <PortalSplashScreen
      badgeLabel="Geographic & Network"
      portalTitle="Geographic & Network Intelligence"
      portalSubtitle="Akses peta sebaran masjid, analisis kelayakan lokasi, cakupan jaringan ISP, dan prioritas perluasan wilayah Indonesia."
      ctaHref="/geo/login"
      ctaLabel="Masuk ke Geo & Network"
      secondaryHref="/geo/dashboard"
      secondaryLabel="Buka Dashboard Geospasial"
      icon={MapPin}
    />
  );
}
