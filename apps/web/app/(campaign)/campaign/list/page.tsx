'use client';

import { CampaignReview } from '@/components/admin/CampaignReview';
import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useAuth } from '@/lib/auth/AuthContext';

export default function CampaignListPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  return (
    <CampaignShell title="Tinjau Kampanye" showBack backHref="/campaign/dashboard">
      <CampaignReview caps={caps} />
    </CampaignShell>
  );
}
