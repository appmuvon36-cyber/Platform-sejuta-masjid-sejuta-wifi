'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { cardClass, secondaryButton } from '@/components/portal/Controls';
import { ImpactMetricsGrid } from '@/components/sponsor/ImpactMetricsGrid';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { useSponsorMember } from '@/lib/auth/usePortalMember';
import { listSponsorImpactReports, type ImpactReportView } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { ChevronRight, FileBarChart2, Globe, Printer } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function SponsorReportsPage() {
  const member = useSponsorMember();
  const reports = useResource((signal) => listSponsorImpactReports(signal), [], member);
  const [open, setOpen] = useState<ImpactReportView | null>(null);

  return (
    <SponsorShell title="Laporan & Publikasi" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Laporan dampak diterbitkan oleh tim platform resmi dari data alokasi dan layanan yang tercatat. Angka dibekukan
          saat laporan dibuat dan tidak memuat data pribadi warga.
        </p>

        {reports.error ? (
          <ApiErrorPanel error={reports.error} onRetry={reports.reload} />
        ) : !reports.data ? (
          <LoadingPanel />
        ) : reports.data.length === 0 ? (
          <EmptyPanel title="Belum ada laporan dampak terbit" />
        ) : (
          <div className="space-y-2.5">
            {reports.data.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setOpen(r)}
                className={`${cardClass} w-full text-left flex items-center justify-between gap-3 hover:border-[#15803D]`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                    <FileBarChart2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{r.title}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                      {r.agreement_number} • {formatDate(r.period_start)} – {formatDate(r.period_end)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </button>
            ))}
          </div>
        )}

        <section className={`${cardClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
          <div className="flex items-start gap-2.5 text-xs text-[#102F60] dark:text-slate-200">
            <Globe className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
            <p>Atur apakah nama organisasi Anda ditampilkan sebagai sponsor di portal publik.</p>
          </div>
          <Link href="/sponsor/account" className={secondaryButton}>
            Pengaturan Publikasi
          </Link>
        </section>
      </div>

      <ModalCard
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open?.title ?? ''}
        subtitle={open ? `${open.agreement_number} • ${formatDate(open.period_start)} – ${formatDate(open.period_end)}` : undefined}
        maxWidthClass="sm:max-w-2xl"
        footer={
          <button type="button" onClick={() => window.print()} className={secondaryButton}>
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>
        }
      >
        {open && (
          <div className="space-y-3">
            <ImpactMetricsGrid metrics={open.metrics} />
            {open.narrative && <p className="text-xs leading-relaxed whitespace-pre-line">{open.narrative}</p>}
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Diterbitkan {formatDate(open.published_at)}</p>
          </div>
        )}
      </ModalCard>
    </SponsorShell>
  );
}
