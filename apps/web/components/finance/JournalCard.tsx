'use client';

import { formatDate, formatDateTime, formatRupiah } from '@/lib/api/labels';
import type { JournalView } from '@sejuta/api-client';
import React from 'react';

const SOURCE: Record<string, string> = { transaction: 'Transaksi', adjustment: 'Koreksi', reversal: 'Pembalikan' };

/** A posted journal with its balanced debit and credit lines. */
export function JournalCard({ journal }: { journal: JournalView }) {
  return (
    <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="font-mono text-[#102F60] dark:text-white">{journal.journal_number}</strong>
        <span className="text-[11px] text-[#5B6474] dark:text-slate-400">
          {SOURCE[journal.source_type]} • tanggal posting {formatDate(journal.posting_date)}
        </span>
      </div>
      <p>{journal.description}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-left text-[#5B6474] dark:text-slate-400">
              <th className="py-1 pr-2 font-semibold">Akun</th>
              <th className="py-1 px-2 font-semibold text-right">Debit</th>
              <th className="py-1 pl-2 font-semibold text-right">Kredit</th>
            </tr>
          </thead>
          <tbody>
            {journal.entries.map((e) => (
              <tr key={e.id} className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                <td className="py-1 pr-2">
                  {e.account_code} • {e.account_name}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">{Number(e.debit) > 0 ? formatRupiah(e.debit, e.currency) : ''}</td>
                <td className="py-1 pl-2 text-right tabular-nums">{Number(e.credit) > 0 ? formatRupiah(e.credit, e.currency) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] text-[#5B6474] dark:text-slate-400">
        Diposting {journal.posted_by_name ?? '-'} • {formatDateTime(journal.posted_at)}
        {journal.approved_by_name ? ` • disetujui ${journal.approved_by_name}` : ''}
      </p>
    </div>
  );
}
