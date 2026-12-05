'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Stat, cardClass, inputClass } from '@/components/portal/Controls';
import { TicketThread } from '@/components/support/TicketThread';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDateTime } from '@/lib/api/labels';
import { TICKET_PRIORITY, TICKET_STATUS, ticketCategoryLabel } from '@/lib/api/supportLabels';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { getSupportSummary, listTicketQueue, type QueueFilters } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Search } from 'lucide-react';
import React, { useState } from 'react';

/** Operator ticket queue with live summary, filters and the ticket thread in a dialog. */
export function TicketQueue() {
  const { me } = useAuth();
  const manager = (me?.capabilities ?? []).includes('support.ticket.manage');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assignment, setAssignment] = useState<QueueFilters['assignment']>('any');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useDebounced(query.trim(), 400);
  const filters: QueueFilters = { status: status || undefined, priority: priority || undefined, assignment, q: q || undefined };
  const summary = useResource((signal) => getSupportSummary(signal), []);
  const queue = useResource((signal) => listTicketQueue(filters, signal), [filters]);
  const refresh = () => {
    queue.reload();
    summary.reload();
  };
  const openCount = summary.data?.by_status.find((s) => s.status === 'open')?.count ?? 0;

  return (
    <div className="space-y-4">
      {summary.error ? (
        <ApiErrorPanel error={summary.error} onRetry={summary.reload} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Tiket Terbuka" value={summary.data ? openCount : '-'} tone="blue" />
          <Stat label="Belum Ditugaskan" value={summary.data?.unassigned_open ?? '-'} tone="amber" />
          <Stat label="Mendesak" value={summary.data?.urgent_open ?? '-'} tone="red" />
          <Stat
            label="Respons Pertama (median)"
            value={summary.data?.median_first_response_minutes != null ? `${summary.data.median_first_response_minutes} mnt` : '-'}
          />
        </div>
      )}

      <section className={`${cardClass} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2`}>
        <div className="relative lg:col-span-1">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nomor atau subjek tiket" aria-label="Cari tiket" className={`${inputClass} pl-9`} />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status" className={`${inputClass} font-bold`}>
          <option value="">Semua status</option>
          {Object.entries(TICKET_STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter prioritas" className={`${inputClass} font-bold`}>
          <option value="">Semua prioritas</option>
          {Object.entries(TICKET_PRIORITY).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select value={assignment} onChange={(e) => setAssignment(e.target.value as QueueFilters['assignment'])} aria-label="Filter penugasan" className={`${inputClass} font-bold`}>
          <option value="any">Semua penugasan</option>
          <option value="me">Ditugaskan ke saya</option>
          <option value="unassigned">Belum ditugaskan</option>
        </select>
      </section>

      {queue.error ? (
        <ApiErrorPanel error={queue.error} onRetry={queue.reload} />
      ) : !queue.data ? (
        <LoadingPanel />
      ) : queue.data.length === 0 ? (
        <EmptyPanel title="Tidak ada tiket pada filter ini." />
      ) : (
        <div className="space-y-2">
          {queue.data.map((t) => (
            <button key={t.id} type="button" onClick={() => setOpenId(t.id)} className={`${cardClass} w-full text-left space-y-1 hover:border-[#15803D]`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{t.ticket_number}</span>
                {TICKET_STATUS[t.status] && <Badge tone={TICKET_STATUS[t.status].tone}>{TICKET_STATUS[t.status].label}</Badge>}
                {TICKET_PRIORITY[t.priority] && <Badge tone={TICKET_PRIORITY[t.priority].tone}>{TICKET_PRIORITY[t.priority].label}</Badge>}
              </div>
              <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{t.subject}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {ticketCategoryLabel(t.category)} • {t.requester_name ?? 'Pemohon'} • diperbarui {formatDateTime(t.updated_at)} • {t.assigned_to_name ?? 'belum ditugaskan'}
              </p>
            </button>
          ))}
        </div>
      )}

      <ModalCard open={openId !== null} onClose={() => setOpenId(null)} title="Detail Tiket" maxWidthClass="max-w-2xl">
        {openId && <TicketThread ticketId={openId} manager={manager} selfId={me?.actor.id ?? null} onChanged={refresh} />}
      </ModalCard>
    </div>
  );
}
