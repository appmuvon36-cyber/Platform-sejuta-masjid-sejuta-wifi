'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { CampaignReview } from '@/components/admin/CampaignReview';
import { useAuth } from '@/lib/auth/AuthContext';
import React from 'react';

export default function AdminCampaignsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);

  return (
    <AdminShell title="Kampanye & Aktivasi" showBack backHref="/admin/dashboard">
      {caps.has('campaign.read_scoped') ? (
        <CampaignReview caps={caps} />
      ) : (
        <p className="text-xs text-[#5B6474] dark:text-slate-300">Akun Anda tidak memiliki izin melihat kampanye.</p>
      )}
    </AdminShell>
  );
}
