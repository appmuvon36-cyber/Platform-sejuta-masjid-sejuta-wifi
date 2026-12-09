'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ProviderCandidates } from '@/components/admin/ProviderCandidates';

export default function AdminAllocationsPage() {
  return (
    <AdminShell title="Orkestrasi ISP" showBack backHref="/admin/dashboard">
      <ProviderCandidates />
    </AdminShell>
  );
}
