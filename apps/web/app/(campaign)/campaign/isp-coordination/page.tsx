'use client';

import { ProviderCandidates } from '@/components/admin/ProviderCandidates';
import { CampaignShell } from '@/components/campaign/CampaignShell';

export default function CampaignIspCoordinationPage() {
  return (
    <CampaignShell title="Koordinasi ISP" showBack backHref="/campaign/dashboard">
      <ProviderCandidates />
    </CampaignShell>
  );
}
