'use client';

import { useResource } from '@/lib/api/useResource';
import { listAdminCampaigns, type AdminCampaignView } from '@sejuta/api-client';

/** Campaign stages grouped for the operator's overview. */
export const STAGES: { key: string; label: string; statuses: AdminCampaignView['status'][] }[] = [
  { key: 'review', label: 'Menunggu Tinjauan', statuses: ['under_review', 'changes_required'] },
  { key: 'collecting', label: 'Mengumpulkan Minat', statuses: ['approved', 'published', 'collecting', 'paused'] },
  { key: 'isp', label: 'Validasi & Instalasi ISP', statuses: ['target_reached', 'isp_validation', 'customer_confirmation', 'installation', 'activation_pending'] },
  { key: 'active', label: 'Free WiFi Aktif', statuses: ['active', 'renewal_review', 'renewed'] },
];

/** All campaigns the operator may read (RLS scopes them to the assigned regions). */
export function useOperatorCampaigns() {
  return useResource((signal) => listAdminCampaigns({}, signal), []);
}

export function stageCount(campaigns: AdminCampaignView[], statuses: AdminCampaignView['status'][]): number {
  return campaigns.filter((c) => statuses.includes(c.status)).length;
}

export function progressPct(c: AdminCampaignView): number {
  return c.target_interest_count > 0 ? Math.min(100, Math.round((c.valid_interest_count / c.target_interest_count) * 100)) : 0;
}
