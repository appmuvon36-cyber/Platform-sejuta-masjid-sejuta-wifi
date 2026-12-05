'use client';

import { AccountsManager } from '@/components/finance/AccountsManager';
import { FinanceShell } from '@/components/finance/FinanceShell';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Field, Stat, Tabs, cardClass, inputClass, secondaryButton } from '@/components/portal/Controls';
import { formatDate, formatRupiah, todayIso } from '@/lib/api/labels';
import { ACCOUNT_TYPE_LABELS, CATEGORY_LABELS } from '@/lib/api/financeLabels';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { getFinanceReport } from '@sejuta/api-client';
import { Printer } from 'lucide-react';
import React, { useState } from 'react';

type Tab = 'LAPORAN' | 'AKUN';

function firstOfMonth(): string {
  return `${todayIso().slice(0, 8)}01`;
}

export default function FinanceReportsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const [tab, setTab] = useState<Tab>('LAPORAN');
  const [start, setStart] = useState(firstOfMonth);
  const [end, setEnd] = useState(todayIso);
  const valid = Boolean(start && end && start <= end);
  const report = useResource((signal) => getFinanceReport(start, end, signal), [start, end], valid);

  const inflow = (report.data?.categories ?? []).filter((c) => c.direction === 'inflow').reduce((sum, c) => sum + Number(c.amount), 0);
  const outflow = (report.data?.categories ?? []).filter((c) => c.direction === 'outflow').reduce((sum, c) => sum + Number(c.amount), 0);

  return (
    <FinanceShell title="Laporan Keuangan" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        {caps.has('finance.ledger.read') && (
          <Tabs<Tab> value={tab} onChange={setTab} options={[{ id: 'LAPORAN', label: 'Laporan Periode' }, { id: 'AKUN', label: 'Bagan Akun & Saldo' }]} />
        )}
        {tab === 'AKUN' && caps.has('finance.ledger.read') ? (
          <AccountsManager canManage={caps.has('finance.account.manage')} />
        ) : (
          <>
            <section className={`${cardClass} flex flex-wrap items-end gap-2 print:hidden`}>
              <Field label="Dari" htmlFor="rp-start">
                <input id="rp-start" type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Sampai" htmlFor="rp-end">
                <input id="rp-end" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
              </Field>
              <button type="button" onClick={() => window.print()} disabled={!report.data} className={secondaryButton}>
                <Printer className="w-4 h-4" /> Cetak
              </button>
            </section>
            {!valid ? (
              <p className="text-xs text-red-600">Tanggal akhir harus setelah tanggal mulai.</p>
            ) : report.error ? (
              <ApiErrorPanel error={report.error} onRetry={report.reload} />
            ) : !report.data ? (
              <LoadingPanel />
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#5B6474] dark:text-slate-300">
                  Periode {formatDate(report.data.period_start)} – {formatDate(report.data.period_end)} • transaksi yang dibalik tidak dihitung.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Stat label="Penerimaan" value={formatRupiah(String(inflow), report.data.currency)} tone="green" />
                  <Stat label="Penyaluran" value={formatRupiah(String(outflow), report.data.currency)} />
                  <Stat label="Selisih" value={formatRupiah(String(inflow - outflow), report.data.currency)} tone={inflow - outflow < 0 ? 'red' : 'green'} />
                </div>
                <section className={`${cardClass} space-y-2`}>
                  <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Rekap per Kategori</h2>
                  {report.data.categories.length === 0 ? (
                    <p className="text-xs text-[#5B6474] dark:text-slate-300">Tidak ada transaksi pada periode ini.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <tbody>
                        {report.data.categories.map((c) => (
                          <tr key={`${c.direction}-${c.category}`} className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                            <td className="py-2">{c.direction === 'inflow' ? 'Penerimaan' : 'Penyaluran'} • {CATEGORY_LABELS[c.category]}</td>
                            <td className="py-2 text-right text-[#5B6474]">{c.transaction_count} transaksi</td>
                            <td className="py-2 text-right font-bold tabular-nums">{formatRupiah(c.amount, report.data?.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
                {report.data.trial_balance.length > 0 && (
                  <section className={`${cardClass} space-y-2`}>
                    <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Neraca Saldo (s.d. akhir periode)</h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="text-left text-[#5B6474] dark:text-slate-300">
                          <tr>
                            <th className="py-2 font-semibold">Akun</th>
                            <th className="py-2 font-semibold text-right">Debit</th>
                            <th className="py-2 font-semibold text-right">Kredit</th>
                            <th className="py-2 font-semibold text-right">Saldo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.data.trial_balance.map((a) => (
                            <tr key={a.id} className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                              <td className="py-2">
                                {a.code} • {a.name} <span className="text-[#5B6474]">({ACCOUNT_TYPE_LABELS[a.account_type]})</span>
                              </td>
                              <td className="py-2 text-right tabular-nums">{formatRupiah(a.debit_total, a.currency)}</td>
                              <td className="py-2 text-right tabular-nums">{formatRupiah(a.credit_total, a.currency)}</td>
                              <td className="py-2 text-right font-bold tabular-nums">{formatRupiah(a.balance, a.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </FinanceShell>
  );
}
