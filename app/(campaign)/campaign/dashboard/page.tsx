'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import { CampaignStatusBadge } from '@/packages/ui/StatusBadge';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Megaphone,
  PlusCircle,
  Router,
  Wifi,
} from 'lucide-react';
import Link from 'next/link';

export default function CampaignDashboardPage() {
  const { campaigns, mosques, interests, campaignSession } = useApp();

  const activeCount = campaigns.filter((c) => c.status === 'ACTIVE' || c.status === 'COLLECTING').length;
  const inProcessCount = campaigns.filter((c) =>
    ['UNDER_REVIEW', 'ISP_VALIDATION', 'CUSTOMER_CONFIRMATION', 'INSTALLATION', 'TARGET_REACHED'].includes(c.status)
  ).length;
  const waitingActivationCount = campaigns.filter(
    (c) => c.status === 'ACTIVATION_PENDING' || c.wifiServiceStatus === 'ACTIVATION_PENDING'
  ).length;
  const totalCount = campaigns.length;

  const totalValid = campaigns.reduce((acc, c) => acc + c.validInterestsCount, 0);
  const totalTarget = campaigns.reduce((acc, c) => acc + c.targetValidInterests, 0) || 1;
  const nationalPct = Math.min(100, Math.round((totalValid / totalTarget) * 100));

  return (
    <CampaignShell>
      <div className="space-y-5">
        {/* Greeting Header */}
        <section className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
                Halo, {campaignSession.adminName} 👋
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
                Kelola dan pantau kampanye program di wilayah {campaignSession.regionScope}.
              </p>
            </div>
            <Link
              href="/campaign/create"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              Buat Kampanye Baru
            </Link>
          </div>
        </section>

        {/* 4 KPI Cards (Screen 03) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {activeCount}
            </p>
            <p className="text-xs font-semibold text-[#172033] dark:text-slate-200">Kampanye Aktif</p>
          </div>

          <div className="rounded-2xl bg-[#FEF3C7] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#B45309] dark:text-amber-300 tabular-nums">
              {inProcessCount}
            </p>
            <p className="text-xs font-semibold text-[#172033] dark:text-slate-200">Dalam Proses</p>
          </div>

          <div className="rounded-2xl bg-[#FEF2F2] dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#B91C1C] dark:text-red-400 tabular-nums">
              {waitingActivationCount}
            </p>
            <p className="text-xs font-semibold text-[#172033] dark:text-slate-200">Menunggu Aktivasi</p>
          </div>

          <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-4 text-center space-y-1">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-[#56B8E8] tabular-nums">
              {totalCount}
            </p>
            <p className="text-xs font-semibold text-[#172033] dark:text-slate-200">Total Kampanye</p>
          </div>
        </section>

        {/* Progres Nasional */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white">
              Progres Wilayah &amp; Nasional
            </h2>
            <span className="text-sm font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
              {nationalPct}%
            </span>
          </div>
          <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#10B981] transition-all duration-500"
              style={{ width: `${nationalPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6474] dark:text-slate-300">
            <span className="font-semibold tabular-nums">
              {totalValid} / {totalTarget} minat rumah tangga tervalidasi ({interests.length} total pengajuan)
            </span>
            <span className="text-[11px] font-medium text-[#1769C2] dark:text-[#56B8E8]">
              Target Program Nasional: 7.200 / 10.000 Masjid
            </span>
          </div>
        </section>

        {/* Quick Action Tiles (Screen 03) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              href: '/campaign/create',
              label: 'Buat Kampanye',
              sub: 'Mulai kampanye masjid',
              icon: PlusCircle,
              tone: 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300',
            },
            {
              href: '/campaign/list',
              label: 'Daftar Kampanye',
              sub: `${totalCount} kampanye tercatat`,
              icon: ClipboardList,
              tone: 'bg-sky-50 text-[#1769C2] dark:bg-sky-950/50 dark:text-sky-300',
            },
            {
              href: '/campaign/monitoring',
              label: 'Monitoring Realtime',
              sub: 'Grafik harian & target',
              icon: Activity,
              tone: 'bg-amber-50 text-[#B45309] dark:bg-amber-950/50 dark:text-amber-300',
            },
            {
              href: '/campaign/reports',
              label: 'Laporan',
              sub: 'Statistik & ekspor PDF',
              icon: BarChart3,
              tone: 'bg-indigo-50 text-[#102F60] dark:bg-slate-800 dark:text-white',
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center text-center gap-2 hover:border-[#15803D] transition shadow-xs"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${tile.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">{tile.label}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-0.5">{tile.sub}</p>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Koordinasi ISP & Alur Program Banner */}
        <section className="rounded-2xl bg-[#102F60] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Router className="w-5 h-5 text-[#56B8E8]" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold">Koordinasi &amp; Penetapan ISP Mitra</h2>
              <p className="text-xs text-slate-200 leading-relaxed">
                Tetapkan mitra ISP terverifikasi saat kampanye mencapai target 25 rumah tangga tervalidasi atau siap survei instalasi.
              </p>
            </div>
          </div>
          <Link
            href="/campaign/isp-coordination"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0"
          >
            Buka Koordinasi ISP
          </Link>
        </section>

        {/* Ringkasan Kampanye Terbaru */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white inline-flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#15803D]" />
              Kampanye Masjid Terkini
            </h2>
            <Link
              href="/campaign/list"
              className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {campaigns.slice(0, 4).map((camp) => {
              const mosque = mosques.find((m) => m.id === camp.mosqueId);
              const pct = Math.min(100, Math.round((camp.validInterestsCount / camp.targetValidInterests) * 100));
              return (
                <Link
                  key={camp.id}
                  href={`/campaign/list/${camp.id}`}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-3.5 hover:border-[#1769C2] transition shadow-xs"
                >
                  <img
                    src={mosque?.imageUrl || '/images/mosque_al_ikhlas.jpg'}
                    alt={mosque?.name || camp.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-sm text-[#102F60] dark:text-white truncate">
                        {mosque?.name || camp.title}
                      </p>
                      <CampaignStatusBadge status={camp.status} />
                    </div>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-300 truncate">
                      {mosque ? `${mosque.district}, ${mosque.city}` : 'Wilayah Bogor'}
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct >= 100 ? 'bg-[#15803D]' : 'bg-[#10B981]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-[#102F60] dark:text-white tabular-nums shrink-0">
                        {camp.validInterestsCount}/{camp.targetValidInterests} ({pct}%)
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* PRD Reminder Footer */}
        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 text-xs text-[#102F60] dark:text-slate-200 flex items-start gap-2.5">
          {waitingActivationCount > 0 ? (
            <Clock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          )}
          <p className="leading-relaxed">
            <strong>Kepatuhan Program:</strong> Status <em>Target Tercapai (25)</em> berbeda dengan <em>Free WiFi Aktif</em>. WiFi gratis masjid selama 12 bulan baru aktif setelah bukti instalasi diverifikasi.
          </p>
        </section>
      </div>
    </CampaignShell>
  );
}
