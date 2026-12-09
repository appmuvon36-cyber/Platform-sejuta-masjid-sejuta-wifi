'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, cardClass, inputClass } from '@/components/portal/Controls';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import { ALLOCATION_PURPOSE, ALLOCATION_STATUS, SERVICE_STATUS } from '@/lib/api/sponsorLabels';
import { useResource } from '@/lib/api/useResource';
import { useSponsorMember } from '@/lib/auth/usePortalMember';
import { getSponsorAgreement, listSponsorAgreements } from '@sejuta/api-client';
import { Building2 } from 'lucide-react';
import { useState } from 'react';

export default function SponsorMonitoringPage() {
  const member = useSponsorMember();
  const agreements = useResource((signal) => listSponsorAgreements(signal), [], member);
  const [chosen, setChosen] = useState('');
  const selectedId = chosen || agreements.data?.[0]?.id || '';
  const detail = useResource((signal) => getSponsorAgreement(selectedId, signal), [selectedId], member && selectedId !== '');
  const allocations = detail.data?.allocations ?? [];
  const active = allocations.filter((a) => a.service_status === 'active' || a.service_status === 'renewed').length;

  return (
    <SponsorShell title="Monitoring Realisasi" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        {agreements.error ? (
          <ApiErrorPanel error={agreements.error} onRetry={agreements.reload} />
        ) : !agreements.data ? (
          <LoadingPanel />
        ) : agreements.data.length === 0 ? (
          <EmptyPanel title="Belum ada perjanjian program" />
        ) : (
          <>
            <div className="max-w-md">
              <label htmlFor="agreement" className="block text-xs font-bold mb-1">
                Perjanjian Program
              </label>
              <select id="agreement" value={selectedId} onChange={(e) => setChosen(e.target.value)} className={inputClass}>
                {agreements.data.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.agreement_number} — {a.title}
                  </option>
                ))}
              </select>
            </div>

            {detail.error ? (
              <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
            ) : !detail.data ? (
              <LoadingPanel />
            ) : (
              <>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">
                  {allocations.length} alokasi • {active} layanan WiFi aktif. Status layanan diperbarui otomatis dari
                  pekerjaan instalasi mitra ISP.
                </p>
                {allocations.length === 0 ? (
                  <EmptyPanel title="Belum ada alokasi pada perjanjian ini" />
                ) : (
                  <div className="space-y-2">
                    {allocations.map((a) => (
                      <div key={a.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-2`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{a.mosque_name ?? 'Program umum'}</p>
                            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                              {a.campaign_title ?? '-'} • {ALLOCATION_PURPOSE[a.purpose] ?? a.purpose} • {formatDate(a.approved_at)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold tabular-nums">{formatRupiah(a.allocated_amount, a.currency)}</span>
                          <Badge tone={ALLOCATION_STATUS[a.status]?.tone ?? 'slate'}>{ALLOCATION_STATUS[a.status]?.label ?? a.status}</Badge>
                          <Badge tone={a.service_status ? (SERVICE_STATUS[a.service_status]?.tone ?? 'slate') : 'slate'}>
                            {a.service_status ? (SERVICE_STATUS[a.service_status]?.label ?? a.service_status) : 'Belum ada layanan'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </SponsorShell>
  );
}
