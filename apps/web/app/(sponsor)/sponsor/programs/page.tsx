'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Tabs, secondaryButton } from '@/components/portal/Controls';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatDate, formatRupiah } from '@/lib/api/labels';
import { AGREEMENT_STATUS, PAYMENT_STATUS, PROGRAM_TYPE } from '@/lib/api/sponsorLabels';
import { useResource } from '@/lib/api/useResource';
import { useSponsorMember } from '@/lib/auth/usePortalMember';
import { listSponsorAgreements } from '@sejuta/api-client';
import { ChevronRight, MessageSquarePlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

type TabKey = 'ALL' | 'ACTIVE' | 'ENDED';

export default function SponsorProgramsPage() {
  const [tab, setTab] = useState<TabKey>('ALL');
  const member = useSponsorMember();
  const agreements = useResource((signal) => listSponsorAgreements(signal), [], member);
  const items = agreements.data ?? [];
  const ended = (status: string) => status === 'completed' || status === 'terminated';
  const filtered = items.filter((a) => (tab === 'ACTIVE' ? !ended(a.status) : tab === 'ENDED' ? ended(a.status) : true));

  return (
    <SponsorShell title="Program Saya" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { id: 'ALL', label: `Semua (${items.length})` },
              { id: 'ACTIVE', label: `Berjalan (${items.filter((a) => !ended(a.status)).length})` },
              { id: 'ENDED', label: `Selesai (${items.filter((a) => ended(a.status)).length})` },
            ]}
          />
          <Link href="/support/tickets/new?category=sponsorship" className={secondaryButton}>
            <MessageSquarePlus className="w-4 h-4" />
            Usulkan Program Baru
          </Link>
        </div>

        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Perjanjian program disusun dan diaktifkan oleh tim platform resmi. Usulan program baru dikirim melalui tiket
          dukungan kategori Sponsorship.
        </p>

        {agreements.error ? (
          <ApiErrorPanel error={agreements.error} onRetry={agreements.reload} />
        ) : agreements.loading && !agreements.data ? (
          <LoadingPanel />
        ) : filtered.length === 0 ? (
          <EmptyPanel title="Belum ada perjanjian pada daftar ini" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((item) => {
              const committed = Number(item.committed_amount);
              const pct = committed > 0 ? Math.min(100, Math.round((Number(item.allocated_amount) / committed) * 100)) : 0;
              return (
                <Link
                  key={item.id}
                  href={`/sponsor/programs/${item.id}`}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3 hover:border-[#15803D] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                        {item.agreement_number} • {PROGRAM_TYPE[item.program_type] ?? item.program_type}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={AGREEMENT_STATUS[item.status]?.tone ?? 'slate'}>{AGREEMENT_STATUS[item.status]?.label ?? item.status}</Badge>
                    <Badge tone={PAYMENT_STATUS[item.payment_status]?.tone ?? 'slate'}>
                      {PAYMENT_STATUS[item.payment_status]?.label ?? item.payment_status}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                      <span>Teralokasi {formatRupiah(item.allocated_amount, item.currency)}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                      <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                    Komitmen {formatRupiah(item.committed_amount, item.currency)} • {formatDate(item.start_date)} – {formatDate(item.end_date)}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </SponsorShell>
  );
}
