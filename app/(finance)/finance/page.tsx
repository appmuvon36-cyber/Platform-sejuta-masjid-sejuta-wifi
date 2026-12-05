'use client';

import { PortalSplashScreen } from '@/packages/ui/SplashScreen';
import { Wallet } from 'lucide-react';

export default function FinanceSplashPage() {
  return (
    <PortalSplashScreen
      badgeLabel="Finance & Reconciliation"
      portalTitle="Finance Management"
      portalSubtitle="Kelola penerimaan dana sponsor/CSR, penyaluran mitra ISP/vendor, rekonsiliasi mutasi, anggaran program, dan jejak audit."
      ctaHref="/finance/login"
      ctaLabel="Masuk ke Finance Management"
      secondaryHref="/finance/dashboard"
      secondaryLabel="Buka Dashboard Keuangan"
      icon={Wallet}
    />
  );
}
