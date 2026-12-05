'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export default function FinanceNotificationsPage() {
  return (
    <FinanceShell title="Notifikasi" showBack backHref="/finance/dashboard">
      <div className="max-w-2xl mx-auto">
        <NotificationCenter categories={['finance', 'system', 'account']} loginHref="/finance/login" />
      </div>
    </FinanceShell>
  );
}
