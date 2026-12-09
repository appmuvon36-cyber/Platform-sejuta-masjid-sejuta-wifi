'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge } from '@/components/portal/Controls';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatRupiah } from '@/lib/api/labels';
import { AGREEMENT_STATUS, PROGRAM_TYPE } from '@/lib/api/sponsorLabels';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import { getSponsorSummary, listSponsorAgreements } from '@sejuta/api-client';
import { Activity, BarChart3, ChevronRight, FileText, HandHeart, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';

export default function SponsorDashboardPage() {
  const { sponsorSession } = useApp();
  const summary = useResource((signal) => getSponsorSummary(signal), [], sponsorSession.loggedIn);
  const agreements = useResource((signal) => listSponsorAgreements(signal), [], sponsorSession.loggedIn);

  const data = summary.data;
  const committed = Number(data?.committed_amount ?? 0);
  const allocated = Number(data?.allocated_amount ?? 0);
  const pct = committed > 0 ? Math.min(100, Math.round((allocated / committed) * 100)) : 0;

  return (
    <SponsorShell>
      <div className="space-y-5">
        {summary.error ? (
          <ApiErrorPanel error={summary.error} onRetry={summary.reload} />
        ) : !data ? (
          <LoadingPanel />
        ) : (
          <>
            <section className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
                Halo, {data.sponsor.display_name} 👋
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
                {sponsorSession.roleLabel} • Dana diterima platform:{' '}
                <strong className="tabular-nums">{formatRupiah(data.funded_amount)}</strong>
              </p>
            </section>

            <section className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
                <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {data.active_agreements}
                </p>
                <p className="text-xs font-semibold">Program Aktif</p>
              </div>
              <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
                <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-[#56B8E8] tabular-nums">
                  {data.mosques_reached}
                </p>
                <p className="text-xs font-semibold">Masjid Didukung</p>
              </div>
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-[#5B6474] dark:text-slate-300">Dana Teralokasi</span>
                <span className="text-sm font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">{pct}%</span>
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {formatRupiah(data.allocated_amount)}
              </p>
              <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#10B981]" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                Alokasi disetujui {formatRupiah(data.allocated_amount)} dari komitmen {formatRupiah(data.committed_amount)} •{' '}
                {data.services_active} layanan WiFi aktif
              </p>
            </section>

            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { href: '/sponsor/programs', label: 'Program', sub: `${agreements.data?.length ?? 0} perjanjian`, icon: HandHeart },
                { href: '/sponsor/monitoring', label: 'Realisasi', sub: `${data.services_active} layanan aktif`, icon: Activity },
                { href: '/sponsor/impact', label: 'Dampak', sub: `${data.mosques_reached} masjid`, icon: Sparkles },
                { href: '/sponsor/reports', label: 'Laporan', sub: `${data.published_reports} laporan terbit`, icon: FileText },
              ].map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link
                    key={tile.href}
                    href={tile.href}
                    className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center text-center gap-2 hover:border-[#15803D] transition shadow-xs"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">{tile.label}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{tile.sub}</p>
                    </div>
                  </Link>
                );
              })}
            </section>
          </>
        )}

        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-2.5 text-xs text-[#102F60] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Aturan Dana Terikat:</strong> Tim platform resmi mengalokasikan dana sponsor hanya ke kampanye masjid
            terverifikasi sesuai perjanjian kerja sama, dan tidak melebihi dana yang telah diterima.
          </p>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#15803D]" />
              Perjanjian Program
            </h2>
            <Link href="/sponsor/programs" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline">
              Lihat Semua →
            </Link>
          </div>
          {agreements.error ? (
            <ApiErrorPanel error={agreements.error} onRetry={agreements.reload} />
          ) : !agreements.data ? (
            <LoadingPanel />
          ) : agreements.data.length === 0 ? (
            <EmptyPanel title="Belum ada perjanjian program">
              Perjanjian dibuat oleh tim platform setelah pengajuan sponsor Anda diterima.
            </EmptyPanel>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {agreements.data.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  href={`/sponsor/programs/${item.id}`}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{item.title}</p>
                      <Badge tone={AGREEMENT_STATUS[item.status]?.tone ?? 'slate'}>
                        {AGREEMENT_STATUS[item.status]?.label ?? item.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 tabular-nums">
                      {PROGRAM_TYPE[item.program_type] ?? item.program_type} • {formatRupiah(item.committed_amount, item.currency)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </SponsorShell>
  );
}
