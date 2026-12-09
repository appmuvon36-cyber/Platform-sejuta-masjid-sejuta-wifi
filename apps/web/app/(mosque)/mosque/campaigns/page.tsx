'use client';

import { MosqueCampaignManager } from '@/components/campaign/MosqueCampaignManager';
import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';

export default function MosqueCampaignsPage() {
  return (
    <MosqueShell title="Kampanye WiFi" showBack>
      <WithMosque>{(mosque) => <MosqueCampaignManager mosque={mosque} canManage={mosque.can_manage} />}</WithMosque>
    </MosqueShell>
  );
}
