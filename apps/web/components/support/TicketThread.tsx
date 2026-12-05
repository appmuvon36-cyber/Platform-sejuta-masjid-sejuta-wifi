'use client';

import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
  textareaClass,
} from '@/components/portal/Controls';
import { formatDateTime } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { TICKET_PRIORITY, TICKET_STATUS, ticketCategoryLabel } from '@/lib/api/supportLabels';
import { useResource } from '@/lib/api/useResource';
import {
  addTicketMessage,
  getTicket,
  rateTicket,
  resolveTicket,
  setTicketPriority,
  setTicketStatus,
  ticketAction,
  type TicketDetail,
} from '@sejuta/api-client';
import { Send, Star } from 'lucide-react';
import React, { useState } from 'react';

/**
 * One ticket with its conversation. Requesters can reply, reopen, close and
 * rate; operators (`manager`) also assign, change status and priority, add
 * internal notes and resolve.
 */
export function TicketThread({
  ticketId,
  manager,
  selfId,
  onChanged,
}: {
  ticketId: string;
  manager: boolean;
  selfId: string | null;
  onChanged?: () => void;
}) {
  const detail = useResource((signal) => getTicket(ticketId, signal), [ticketId]);
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const [summary, setSummary] = useState('');
  const [resolving, setResolving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<TicketDetail>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      after?.();
      detail.reload();
      onChanged?.();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (detail.error) return <ApiErrorPanel error={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <LoadingPanel />;
  const { ticket, events } = detail.data;
  const status = TICKET_STATUS[ticket.status];
  const priority = TICKET_PRIORITY[ticket.priority];
  const closed = ticket.status === 'closed';
  const operatorActs = manager && !ticket.is_mine;

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{ticket.ticket_number}</span>
          {status && <Badge tone={status.tone}>{status.label}</Badge>}
          {priority && <Badge tone={priority.tone}>{priority.label}</Badge>}
          <Badge tone="slate">{ticketCategoryLabel(ticket.category)}</Badge>
        </div>
        <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">{ticket.subject}</h3>
        <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
          Dibuat {formatDateTime(ticket.created_at)}
          {ticket.requester_name ? ` oleh ${ticket.requester_name}` : ''} • petugas: {ticket.assigned_to_name ?? 'belum ditugaskan'}
        </p>
        {ticket.resolution_summary && (
          <p className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
            <strong>Penyelesaian:</strong> {ticket.resolution_summary}
          </p>
        )}
      </div>

      <ol className="space-y-2">
        {events.map((e) => {
          if (e.event_type === 'message' || e.event_type === 'internal_note') {
            const fromSupport = e.author_role === 'support';
            return (
              <li
                key={e.id}
                className={`p-3 rounded-xl space-y-1 ${
                  e.visibility === 'internal'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800'
                    : fromSupport
                      ? 'bg-[#EBF5FB] dark:bg-[#0F1F3A]'
                      : 'bg-[#F5F7FA] dark:bg-[#0F1F3A]'
                }`}
              >
                <p className="text-[11px] font-bold text-[#102F60] dark:text-white">
                  {e.author_name ?? (fromSupport ? 'Tim Support' : 'Pemohon')}
                  {e.visibility === 'internal' ? ' • catatan internal' : ''}
                </p>
                <p className="whitespace-pre-wrap break-words">{e.body}</p>
                <p className="text-[10px] text-[#5B6474] dark:text-slate-400">{formatDateTime(e.created_at)}</p>
              </li>
            );
          }
          return (
            <li key={e.id} className="text-center text-[11px] text-[#5B6474] dark:text-slate-400">
              {e.event_type === 'status_change'
                ? `Status: ${TICKET_STATUS[e.from_status ?? '']?.label ?? e.from_status ?? '-'} → ${TICKET_STATUS[e.to_status ?? '']?.label ?? e.to_status ?? '-'}`
                : e.body ?? 'Penugasan diperbarui'}{' '}
              • {formatDateTime(e.created_at)}
            </li>
          );
        })}
      </ol>

      <FormError message={error} />

      {!closed && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const text = reply.trim();
            if (!text) return;
            void run(() => addTicketMessage(ticketId, text, internal), () => setReply(''));
          }}
        >
          <Field label={internal ? 'Catatan internal (tidak terlihat pemohon)' : 'Balasan'} htmlFor={`reply-${ticketId}`}>
            <textarea id={`reply-${ticketId}`} rows={3} maxLength={4000} value={reply} onChange={(e) => setReply(e.target.value)} className={textareaClass} />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {operatorActs ? (
              <label className="inline-flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="rounded accent-[#15803D]" />
                Catatan internal
              </label>
            ) : (
              <span />
            )}
            <button type="submit" disabled={busy || !reply.trim()} className={primaryButton}>
              <Send className="w-4 h-4" /> Kirim
            </button>
          </div>
        </form>
      )}

      {operatorActs && !closed && (
        <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-2">
          <p className="font-bold text-[#102F60] dark:text-white">Tindakan petugas</p>
          <div className="flex flex-wrap gap-2">
            {ticket.assigned_to === selfId ? (
              <button type="button" disabled={busy} onClick={() => void run(() => ticketAction(ticketId, 'unassign'))} className={secondaryButton}>
                Lepas tugas
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => void run(() => ticketAction(ticketId, 'assign'))} className={secondaryButton}>
                Tangani tiket ini
              </button>
            )}
            {(ticket.status === 'open' || ticket.status === 'waiting_requester' || ticket.status === 'resolved') && (
              <button type="button" disabled={busy} onClick={() => void run(() => setTicketStatus(ticketId, 'in_progress'))} className={secondaryButton}>
                Tandai diproses
              </button>
            )}
            {(ticket.status === 'open' || ticket.status === 'in_progress') && (
              <button type="button" disabled={busy} onClick={() => void run(() => setTicketStatus(ticketId, 'waiting_requester'))} className={secondaryButton}>
                Minta info pemohon
              </button>
            )}
            {ticket.status === 'resolved' && (
              <button type="button" disabled={busy} onClick={() => void run(() => setTicketStatus(ticketId, 'closed'))} className={secondaryButton}>
                Tutup tiket
              </button>
            )}
            {ticket.status !== 'resolved' && (
              <button type="button" disabled={busy} onClick={() => setResolving((v) => !v)} className={successButton}>
                Selesaikan
              </button>
            )}
            <select
              value={ticket.priority}
              disabled={busy}
              onChange={(e) => void run(() => setTicketPriority(ticketId, e.target.value as 'low' | 'normal' | 'high' | 'urgent'))}
              aria-label="Prioritas"
              className={`${inputClass} w-auto font-bold`}
            >
              {Object.entries(TICKET_PRIORITY).map(([key, v]) => (
                <option key={key} value={key}>Prioritas {v.label}</option>
              ))}
            </select>
          </div>
          {resolving && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => resolveTicket(ticketId, summary.trim()), () => {
                  setResolving(false);
                  setSummary('');
                });
              }}
            >
              <Field label="Ringkasan penyelesaian (terlihat pemohon)" htmlFor={`summary-${ticketId}`}>
                <textarea id={`summary-${ticketId}`} rows={3} minLength={3} maxLength={1000} required value={summary} onChange={(e) => setSummary(e.target.value)} className={textareaClass} />
              </Field>
              <button type="submit" disabled={busy} className={successButton}>Simpan penyelesaian</button>
            </form>
          )}
        </div>
      )}

      {ticket.is_mine && (
        <div className="flex flex-wrap gap-2">
          {ticket.status === 'resolved' && (
            <>
              <button type="button" disabled={busy} onClick={() => void run(() => ticketAction(ticketId, 'close'))} className={successButton}>
                Masalah sudah selesai
              </button>
              <button type="button" disabled={busy} onClick={() => void run(() => ticketAction(ticketId, 'reopen'))} className={dangerButton}>
                Buka kembali
              </button>
            </>
          )}
        </div>
      )}

      {ticket.is_mine && (ticket.status === 'resolved' || closed) && ticket.satisfaction_rating === null && (
        <div className="space-y-1.5">
          <p className="font-bold">Beri penilaian layanan</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                disabled={busy}
                onClick={() => void run(() => rateTicket(ticketId, n))}
                aria-label={`Nilai ${n} dari 5`}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-center text-[#B45309] hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                <Star className="w-5 h-5" />
              </button>
            ))}
          </div>
        </div>
      )}
      {ticket.satisfaction_rating !== null && (
        <p className="text-[#5B6474] dark:text-slate-300">Penilaian pemohon: {ticket.satisfaction_rating} dari 5</p>
      )}
    </div>
  );
}
