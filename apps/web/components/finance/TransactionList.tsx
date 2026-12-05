'use client';

import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, cardClass, inputClass } from '@/components/portal/Controls';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import { CATEGORY_LABELS, INFLOW_CATEGORIES, OUTFLOW_CATEGORIES, TRANSACTION_STATUS } from '@/lib/api/financeLabels';
import { useDebounced } from '@/lib/api/useDebounced';
import { usePagedList } from '@/lib/api/usePagedList';
import { searchTransactions, type TransactionFilters, type TransactionView } from '@sejuta/api-client';
import { Search } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

/** Searchable, cursor-paginated transaction list. `renderAction` adds a per-row control. */
export function TransactionList({
  direction,
  status,
  reloadKey = 0,
  renderAction,
}: {
  direction?: 'inflow' | 'outflow';
  status?: TransactionFilters['status'];
  reloadKey?: number;
  renderAction?: (t: TransactionView) => React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const q = useDebounced(query.trim(), 400);
  const filters: TransactionFilters = { direction, status, category: category || undefined, q: q || undefined, dateFrom: from || undefined, dateTo: to || undefined };
  const list = usePagedList((cursor, signal) => searchTransactions(filters, cursor, signal), [filters, reloadKey]);
  const categories = direction === 'inflow' ? INFLOW_CATEGORIES : direction === 'outflow' ? OUTFLOW_CATEGORIES : Object.keys(CATEGORY_LABELS);

  return (
    <div className="space-y-3">
      <section className={`${cardClass} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2`}>
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nomor, pihak, referensi..." aria-label="Cari transaksi" className={`${inputClass} pl-9`} />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter kategori" className={`${inputClass} font-bold`}>
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" className={inputClass} />
        <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" className={inputClass} />
      </section>
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : list.loading && list.items.length === 0 ? (
        <LoadingPanel />
      ) : list.items.length === 0 ? (
        <EmptyPanel title="Belum ada transaksi pada filter ini." />
      ) : (
        <div className="space-y-2">
          {list.items.map((t) => (
            <div key={t.id} className={`${cardClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#15803D]`}>
              <Link href={`/finance/transactions/${t.id}`} className="min-w-0 space-y-0.5 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{t.reference_number}</span>
                  <Badge tone={TRANSACTION_STATUS[t.status].tone}>{TRANSACTION_STATUS[t.status].label}</Badge>
                </div>
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{t.counterparty_name}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">
                  {CATEGORY_LABELS[t.category]} • {t.description}
                </p>
                <p className={`text-sm font-extrabold tabular-nums ${t.direction === 'inflow' ? 'text-[#15803D]' : 'text-[#102F60] dark:text-white'}`}>
                  {t.direction === 'inflow' ? '+' : '−'}
                  {formatRupiah(t.amount, t.currency)}
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{formatDate(t.occurred_on)}</p>
              </Link>
              {renderAction?.(t)}
            </div>
          ))}
          {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}
        </div>
      )}
    </div>
  );
}
