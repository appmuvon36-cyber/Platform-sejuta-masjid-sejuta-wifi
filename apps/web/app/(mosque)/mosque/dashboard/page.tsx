'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { MosqueWorkflowGuide } from '@/components/mosque/MosqueWorkflowGuide';
import { ApiErrorPanel } from '@/components/portal/ApiStates';
import { areaLabel, campaignBadgeStatus, mosqueBadgeStatus } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { listMosqueCampaigns, type MosqueProfile } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge, MosqueVerificationBadge } from '@sejuta/ui/StatusBadge';
import { Building2, FileText, LifeBuoy, Send, ShieldCheck, Users, Wifi } from 'lucide-react';
import Link from 'next/link';

const VERIFICATION_HINTS: Record<string, string> = {
  submitted:
    'Pendaftaran masjid sudah diterima dan sedang diverifikasi Team Official Sejuta Masjid Sejuta Wifi. Anda sudah bisa langsung mengajukan kampanye.',
  under_review:
    'Pendaftaran masjid sedang diverifikasi Team Official Sejuta Masjid Sejuta Wifi. Anda sudah bisa langsung mengajukan kampanye.',
  verified: 'Masjid terverifikasi dan tampil di direktori publik.',
  rejected: 'Pendaftaran masjid perlu diperbaiki. Ubah profil sesuai catatan, lalu simpan; masjid otomatis diverifikasi ulang.',
  suspended: 'Masjid sedang ditangguhkan. Hubungi Team Official Sejuta Masjid Sejuta Wifi melalui Tiket Bantuan.',
};

function DashboardBody({ mosque }: { mosque: MosqueProfile }) {
  const campaigns = useResource((signal) => listMosqueCampaigns(mosque.id, signal), [mosque.id]);
  const campaign = campaigns.data?.[0];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E] text-white p-5 sm:p-6 shadow-md space-y-2">
        <p className="text-xs font-semibold text-emerald-200">Assalamu&apos;alaikum,</p>
        <h1 className="text-xl sm:text-2xl font-extrabold break-words">{mosque.name}</h1>
        <p className="text-xs text-slate-200">
          Pengelolaan Masjid{mosque.address ? ` • ${areaLabel(mosque.address.area, 'city')}` : ''}
        </p>
      </section>

      {campaigns.data && <MosqueWorkflowGuide mosque={mosque} campaign={campaign} />}

      <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#102F60] dark:text-white">Status Verifikasi Masjid</p>
          <MosqueVerificationBadge status={mosqueBadgeStatus(mosque.verification_status)} />
        </div>
        <p className="text-xs text-[#5B6474] dark:text-slate-300">{VERIFICATION_HINTS[mosque.verification_status] ?? ''}</p>
        {mosque.verification_note && (
          <p className="text-xs rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-amber-900 dark:text-amber-200">
            <strong>Catatan Team Official:</strong> {mosque.verification_note}
          </p>
        )}
        {mosque.verification_status === 'rejected' && (
          <Link href="/mosque/profile" className="text-xs font-bold text-[#1769C2] hover:underline">
            Perbaiki profil masjid →
          </Link>
        )}
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">Kampanye Terbaru</p>
              {campaign ? (
                <CampaignStatusBadge status={campaignBadgeStatus(campaign.status)} />
              ) : (
                <p className="text-xs font-bold text-[#172033] dark:text-white">Belum ada kampanye</p>
              )}
            </div>
          </div>
          <Link href="/mosque/campaigns" className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline shrink-0">
            Kelola Kampanye →
          </Link>
        </div>

        {Boolean(campaigns.error) && <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />}

        {campaign && (
          <>
            <p className="text-sm font-bold text-[#102F60] dark:text-white">{campaign.title}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {campaign.valid_interest_count}
                </p>
                <p className="text-[11px] sm:text-xs font-semibold text-[#5B6474] dark:text-slate-300 mt-1">Minat Rumah Tangga Valid</p>
              </div>
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                  {campaign.target_interest_count}
                </p>
                <p className="text-[11px] sm:text-xs font-semibold text-[#5B6474] dark:text-slate-300 mt-1">Target Kampanye</p>
              </div>
            </div>
            <CampaignProgress validCount={campaign.valid_interest_count} target={campaign.target_interest_count} />
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <Link
            href="/mosque/campaigns"
            className="min-h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4 shrink-0" />
            {campaign ? 'Lihat Semua Kampanye' : 'Ajukan Kampanye Free WiFi'}
          </Link>
          <Link
            href="/support/tickets/new"
            className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <LifeBuoy className="w-4 h-4 text-[#1769C2] shrink-0" />
            Tiket Bantuan / Pengaduan DKM
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { href: '/mosque/profile', label: 'Profil Masjid', icon: Building2 },
          { href: '/mosque/campaigns', label: 'Kampanye WiFi', icon: Wifi },
          { href: '/mosque/interests', label: 'Data Minat', icon: FileText },
          { href: '/mosque/pengurus', label: 'Pengurus', icon: Users },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.href}
              href={tile.href}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#15803D] transition shadow-xs"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-[#102F60] dark:text-white">{tile.label}</span>
            </Link>
          );
        })}
      </section>

      <section className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-xs text-[#172033] dark:text-slate-200">
        <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="font-bold text-[#102F60] dark:text-white">Kepatuhan Privasi &amp; Penugasan Mitra ISP</p>
          <p className="leading-relaxed">
            Pengurus masjid hanya melihat capaian agregat kampanye. Data kontak dan alamat rumah tangga disimpan terenkripsi dan hanya diproses oleh platform serta ISP mitra yang ditunjuk resmi.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function MosqueDashboardPage() {
  return (
    <MosqueShell>
      <WithMosque>{(mosque) => <DashboardBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
