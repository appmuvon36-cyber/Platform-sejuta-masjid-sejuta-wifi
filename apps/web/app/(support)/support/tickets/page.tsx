'use client';

import { Tabs, successButton } from '@/components/portal/Controls';
import { MyTicketList } from '@/components/support/MyTicketList';
import { SupportShell } from '@/components/support/SupportShell';
import { useResource } from '@/lib/api/useResource';
import { listMyTickets } from '@sejuta/api-client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

type TabKey = 'ALL' | 'ACTIVE' | 'DONE';

export default function SupportTicketsPage() {
  const tickets = useResource((signal) => listMyTickets(signal), []);
  const [tab, setTab] = useState<TabKey>('ALL');
  const all = tickets.data ?? [];
  const done = (status: string) => status === 'resolved' || status === 'closed';
  const items = all.filter((t) => (tab === 'ACTIVE' ? !done(t.status) : tab === 'DONE' ? done(t.status) : true));

  return (
    <SupportShell title="Tiket Bantuan Saya" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { id: 'ALL', label: `Semua (${all.length})` },
              { id: 'ACTIVE', label: `Aktif (${all.filter((t) => !done(t.status)).length})` },
              { id: 'DONE', label: `Selesai (${all.filter((t) => done(t.status)).length})` },
            ]}
          />
          <Link href="/support/tickets/new" className={successButton}>
            <Plus className="w-4 h-4" /> Buat Tiket
          </Link>
        </div>
        <MyTicketList tickets={tickets} items={items} emptyTitle="Belum ada tiket pada daftar ini" />
      </div>
    </SupportShell>
  );
}
