'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { campaignStatusLabel, formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import { listMosqueCampaigns, type MosqueCampaignView, type MosqueProfile } from '@sejuta/api-client';
import { Download, Printer } from 'lucide-react';

/** Quote a CSV cell and neutralise spreadsheet formula injection. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function ReportsBody({ mosque }: { mosque: MosqueProfile }) {
  const { showToast } = useApp();
  const campaigns = useResource((signal) => listMosqueCampaigns(mosque.id, signal), [mosque.id]);
  const items: MosqueCampaignView[] = campaigns.data ?? [];
  const published = items.filter((c) => c.published_at !== null);
  const totalValid = published.reduce((sum, c) => sum + c.valid_interest_count, 0);
  const reached = published.filter((c) => c.target_reached_at !== null).length;

  const exportCsv = () => {
    const rows = [
      ['Masjid', 'Kampanye', 'Status', 'Minat Valid', 'Target', 'Terbit', 'Target Tercapai'],
      ...items.map((c) => [
        mosque.name,
        c.title,
        campaignStatusLabel(c.status),
        String(c.valid_interest_count),
        String(c.target_interest_count),
        c.published_at ? formatDate(c.published_at) : '-',
        c.target_reached_at ? formatDate(c.target_reached_at) : '-',
      ]),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-agregat-${mosque.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan agregat tanpa data pribadi berhasil diunduh (CSV).');
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">Laporan Agregat Kampanye</h1>
        <p className="text-xs text-[#5B6474] dark:text-slate-300">Laporan hanya memuat angka agregat tanpa data pribadi warga.</p>
      </div>

      {campaigns.error ? (
        <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
      ) : campaigns.loading ? (
        <LoadingPanel label="Memuat laporan..." />
      ) : items.length === 0 ? (
        <EmptyPanel title="Belum ada kampanye untuk dilaporkan." />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Kampanye', value: items.length, tone: 'text-[#102F60] dark:text-white' },
              { label: 'Kampanye Terbit', value: published.length, tone: 'text-[#1769C2] dark:text-[#56B8E8]' },
              { label: 'Minat Valid', value: totalValid, tone: 'text-[#15803D] dark:text-emerald-400' },
              { label: 'Target Tercapai', value: reached, tone: 'text-[#B45309] dark:text-amber-400' },
            ].map((tile) => (
              <div key={tile.label} className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4">
                <p className={`text-2xl font-extrabold tabular-nums ${tile.tone}`}>{tile.value.toLocaleString('id-ID')}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">{tile.label}</p>
              </div>
            ))}
          </div>

          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 shadow-xs overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#5B6474] dark:text-slate-400 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <th className="py-2 pr-3 font-bold">Kampanye</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 pr-3 font-bold text-right">Minat Valid / Target</th>
                  <th className="py-2 font-bold">Terbit</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id} className="border-b border-[#E2E8F0] dark:border-[#1E3A5F] last:border-0">
                    <td className="py-2 pr-3 font-semibold text-[#172033] dark:text-white">{c.title}</td>
                    <td className="py-2 pr-3">{campaignStatusLabel(c.status)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {c.valid_interest_count} / {c.target_interest_count}
                    </td>
                    <td className="py-2">{formatDate(c.published_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="flex flex-col sm:flex-row gap-2.5 no-print">
            <button
              type="button"
              onClick={exportCsv}
              className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Unduh Laporan Agregat (CSV)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Cetak / PDF
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function MosqueReportsPage() {
  return (
    <MosqueShell title="Laporan & Statistik" showBack>
      <WithMosque>{(mosque) => <ReportsBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
