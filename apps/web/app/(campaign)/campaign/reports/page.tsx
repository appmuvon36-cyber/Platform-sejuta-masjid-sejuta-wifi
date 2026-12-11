'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { STAGES, progressPct, stageCount, useOperatorCampaigns } from '@/components/campaign/OperatorCampaigns';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Stat, cardClass, secondaryButton } from '@/components/portal/Controls';
import { formatDateTime } from '@/lib/api/labels';
import { Printer } from 'lucide-react';

export default function CampaignReportsPage() {
  const campaigns = useOperatorCampaigns();
  const all = (campaigns.data ?? []).filter((c) => c.status !== 'draft');
  const validTotal = all.reduce((sum, c) => sum + c.valid_interest_count, 0);
  const avg = all.length ? Math.round(all.reduce((sum, c) => sum + progressPct(c), 0) / all.length) : 0;
  const byProvince = new Map<string, { campaigns: number; valid: number; active: number }>();
  for (const c of all) {
    const key = c.province_name ?? 'Provinsi belum tercatat';
    const row = byProvince.get(key) ?? { campaigns: 0, valid: 0, active: 0 };
    row.campaigns += 1;
    row.valid += c.valid_interest_count;
    if (c.status === 'active' || c.status === 'renewal_review' || c.status === 'renewed') row.active += 1;
    byProvince.set(key, row);
  }

  return (
    <CampaignShell title="Laporan Kampanye" showBack backHref="/campaign/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <p className="text-xs text-[#5B6474] dark:text-slate-300">Data langsung dari seluruh kampanye platform.</p>
          <button type="button" onClick={() => window.print()} disabled={!campaigns.data} className={secondaryButton}>
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>
        </div>
        {campaigns.error ? (
          <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
        ) : !campaigns.data ? (
          <LoadingPanel />
        ) : all.length === 0 ? (
          <EmptyPanel title="Belum ada kampanye yang diajukan" />
        ) : (
          <>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Dibuat {formatDateTime(new Date().toISOString())}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Stat label="Kampanye" value={all.length} />
              <Stat label="Minat Tervalidasi" value={validTotal} tone="green" />
              <Stat label="Rata-rata Progres Target" value={`${avg}%`} />
              {STAGES.map((s) => (
                <Stat key={s.key} label={s.label} value={stageCount(all, s.statuses)} />
              ))}
            </div>
            <section className={`${cardClass} overflow-x-auto`}>
              <h2 className="text-sm font-bold text-[#102F60] dark:text-white mb-2">Ringkasan per Provinsi</h2>
              <table className="w-full text-xs">
                <thead className="text-left text-[#5B6474] dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Provinsi</th>
                    <th className="py-2 pr-3 text-right">Kampanye</th>
                    <th className="py-2 pr-3 text-right">Minat Valid</th>
                    <th className="py-2 text-right">WiFi Aktif</th>
                  </tr>
                </thead>
                <tbody>
                  {[...byProvince.entries()].map(([province, row]) => (
                    <tr key={province} className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                      <td className="py-2 pr-3 font-bold">{province}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{row.campaigns}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{row.valid}</td>
                      <td className="py-2 text-right tabular-nums">{row.active}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </CampaignShell>
  );
}
