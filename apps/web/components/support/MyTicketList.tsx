'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge } from '@/components/portal/Controls';
import { formatDateTime } from '@/lib/api/labels';
import { TICKET_STATUS, ticketCategoryLabel } from '@/lib/api/supportLabels';
import type { Resource } from '@/lib/api/useResource';
import type { TicketView } from '@sejuta/api-client';
import { ChevronRight, Ticket } from 'lucide-react';
import Link from 'next/link';

/** The signed-in user's own tickets, each linking to its conversation. */
export function MyTicketList({ tickets, items, emptyTitle }: { tickets: Resource<TicketView[]>; items: TicketView[]; emptyTitle: string }) {
  if (tickets.error) return <ApiErrorPanel error={tickets.error} onRetry={tickets.reload} />;
  if (!tickets.data) return <LoadingPanel />;
  if (items.length === 0) return <EmptyPanel title={emptyTitle} />;
  return (
    <div className="space-y-2.5">
      {items.map((t) => (
        <Link
          key={t.id}
          href={`/support/tickets/${t.id}`}
          className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{t.subject}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                <span className="font-mono">{t.ticket_number}</span> • {ticketCategoryLabel(t.category)} • {formatDateTime(t.updated_at)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge tone={TICKET_STATUS[t.status]?.tone ?? 'slate'}>{TICKET_STATUS[t.status]?.label ?? t.status}</Badge>
            <ChevronRight className="w-4 h-4 text-[#5B6474]" />
          </div>
        </Link>
      ))}
    </div>
  );
}
