'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { Tabs } from '@/components/portal/Controls';
import { ArticleManager } from '@/components/support/ArticleManager';
import { TicketQueue } from '@/components/support/TicketQueue';
import { useAuth } from '@/lib/auth/AuthContext';
import React, { useState } from 'react';

type Tab = 'TIKET' | 'ARTIKEL';

export default function AdminSupportPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const canQueue = caps.has('support.ticket.read_scoped');
  const canArticles = caps.has('support.article.manage');
  const [tab, setTab] = useState<Tab>(canQueue || !canArticles ? 'TIKET' : 'ARTIKEL');
  const options = [
    ...(canQueue ? [{ id: 'TIKET' as const, label: 'Antrean Tiket' }] : []),
    ...(canArticles ? [{ id: 'ARTIKEL' as const, label: 'Pusat Bantuan' }] : []),
  ];

  return (
    <AdminShell title="Support & Pusat Bantuan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        {options.length > 1 && <Tabs<Tab> value={tab} onChange={setTab} options={options} />}
        {options.length === 0 ? (
          <p className="text-xs text-[#5B6474] dark:text-slate-300">Akun Anda tidak memiliki izin modul support.</p>
        ) : tab === 'TIKET' && canQueue ? (
          <TicketQueue />
        ) : (
          <ArticleManager />
        )}
      </div>
    </AdminShell>
  );
}
