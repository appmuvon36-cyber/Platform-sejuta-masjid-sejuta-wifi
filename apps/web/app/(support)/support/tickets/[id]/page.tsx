'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { TicketThread } from '@/components/support/TicketThread';
import { useAuth } from '@/lib/auth/AuthContext';
import { useParams } from 'next/navigation';

export default function SupportTicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { me } = useAuth();

  return (
    <SupportShell title="Detail Tiket" showBack backHref="/support/tickets">
      <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
        <TicketThread ticketId={id} manager={false} selfId={me?.actor.id ?? null} />
      </div>
    </SupportShell>
  );
}
