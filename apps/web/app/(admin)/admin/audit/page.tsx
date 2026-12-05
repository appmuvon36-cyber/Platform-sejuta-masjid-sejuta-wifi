'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDateTime } from '@/lib/api/labels';
import { usePagedList } from '@/lib/api/usePagedList';
import { useDebounced } from '@/lib/api/useDebounced';
import { searchAuditEvents, type AuditEventView, type AuditFilters } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Search } from 'lucide-react';
import React, { useState } from 'react';

const OUTCOME_LABELS: Record<string, string> = {
  success: 'Berhasil',
  denied: 'Ditolak',
  failure: 'Gagal',
};

const OUTCOME_STYLES: Record<string, string> = {
  success: 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300',
  denied: 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300',
  failure: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
};

const inputClass =
  'min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs';

export default function AdminAuditPage() {
  const [action, setAction] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [outcome, setOutcome] = useState<AuditFilters['outcome'] | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<AuditEventView | null>(null);
  const debouncedAction = useDebounced(action.trim(), 400);
  const debouncedResource = useDebounced(resourceType.trim(), 400);

  const filters: AuditFilters = {
    action: debouncedAction || undefined,
    resourceType: debouncedResource || undefined,
    outcome: outcome || undefined,
    occurredFrom: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    occurredTo: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
  };
  const list = usePagedList((cursor, signal) => searchAuditEvents(filters, cursor, signal), [filters]);

  return (
    <AdminShell title="Audit & Keamanan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div>
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Log Audit</h2>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Catatan permanen setiap tindakan sensitif. Metadata pribadi sudah disamarkan oleh server.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="Aksi, mis. finance.transaction.record"
                aria-label="Filter aksi"
                className={`${inputClass} w-full pl-9`}
              />
            </div>
            <input
              type="text"
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value)}
              placeholder="Jenis sumber daya"
              aria-label="Filter jenis sumber daya"
              className={inputClass}
            />
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as AuditFilters['outcome'] | '')}
              aria-label="Filter hasil"
              className={`${inputClass} font-bold`}
            >
              <option value="">Semua Hasil</option>
              <option value="success">Berhasil</option>
              <option value="denied">Ditolak</option>
              <option value="failure">Gagal</option>
            </select>
            <div className="flex gap-2">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" className={`${inputClass} flex-1 min-w-0`} />
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" className={`${inputClass} flex-1 min-w-0`} />
            </div>
          </div>
        </section>

        {list.error ? (
          <ApiErrorPanel error={list.error} onRetry={list.reload} />
        ) : list.loading && list.items.length === 0 ? (
          <LoadingPanel />
        ) : list.items.length === 0 ? (
          <EmptyPanel title="Tidak ada log pada filter saat ini." />
        ) : (
          <div className="space-y-2 text-xs">
            {list.items.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelected(entry)}
                className="w-full text-left p-3 rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#102F60] dark:text-white break-all">{entry.action}</strong>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${OUTCOME_STYLES[entry.outcome] ?? ''}`}>
                    {OUTCOME_LABELS[entry.outcome] ?? entry.outcome}
                  </span>
                </div>
                <p className="text-[#5B6474] dark:text-slate-300">
                  {entry.resource_type}
                  {entry.reason_code ? ` • ${entry.reason_code}` : ''}
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{formatDateTime(entry.occurred_at)}</p>
              </button>
            ))}
            {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}
          </div>
        )}
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.action ?? ''}
        subtitle={selected ? formatDateTime(selected.occurred_at) : undefined}
      >
        {selected && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
            <dt className="font-bold">Hasil</dt>
            <dd>{OUTCOME_LABELS[selected.outcome] ?? selected.outcome}</dd>
            <dt className="font-bold">Sumber daya</dt>
            <dd className="break-all">
              {selected.resource_type}
              {selected.resource_id ? ` • ${selected.resource_id}` : ''}
            </dd>
            <dt className="font-bold">Aktor</dt>
            <dd className="break-all">{selected.actor_profile_id ?? 'Sistem'}</dd>
            {selected.reason_code && (
              <>
                <dt className="font-bold">Kode alasan</dt>
                <dd>{selected.reason_code}</dd>
              </>
            )}
            {selected.user_agent_summary && (
              <>
                <dt className="font-bold">Perangkat</dt>
                <dd>{selected.user_agent_summary}</dd>
              </>
            )}
            {selected.request_id && (
              <>
                <dt className="font-bold">ID permintaan</dt>
                <dd className="break-all font-mono">{selected.request_id}</dd>
              </>
            )}
            <dt className="font-bold col-span-2 mt-2">Metadata</dt>
            <dd className="col-span-2">
              <pre className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] overflow-x-auto text-[11px]">
                {JSON.stringify(selected.metadata_redacted, null, 2)}
              </pre>
            </dd>
          </dl>
        )}
      </ModalCard>
    </AdminShell>
  );
}
