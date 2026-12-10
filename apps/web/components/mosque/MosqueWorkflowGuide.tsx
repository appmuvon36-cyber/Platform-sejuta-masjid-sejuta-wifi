import type { MosqueProfile } from '@sejuta/api-client';
import { CheckCircle2, Clock, Lock } from 'lucide-react';
import Link from 'next/link';

type StepState = 'done' | 'current' | 'waiting' | 'locked';

interface Step {
  title: string;
  detail: string;
  state: StepState;
  action?: { href: string; label: string };
}

interface CampaignSummary {
  status: string;
  valid_interest_count: number;
  target_interest_count: number;
}

const CAMPAIGN_NEEDS_ACTION = new Set(['draft', 'changes_required', 'cancelled', 'rejected']);
const CAMPAIGN_IN_REVIEW = new Set(['under_review', 'approved']);
const CAMPAIGN_COLLECTING = new Set(['published', 'collecting', 'paused']);

function profileStep(mosque: MosqueProfile): Step {
  const title = 'Lengkapi profil & ajukan verifikasi';
  switch (mosque.verification_status) {
    case 'verified':
      return { title, state: 'done', detail: 'Masjid sudah terverifikasi dan tampil di direktori publik.' };
    case 'submitted':
    case 'under_review':
      return {
        title,
        state: 'waiting',
        detail: 'Data masjid sedang ditinjau Team Official Sejuta Masjid Sejuta Wifi. Anda akan mendapat notifikasi.',
      };
    case 'suspended':
      return {
        title,
        state: 'waiting',
        detail: 'Masjid sedang ditangguhkan. Hubungi Team Official melalui Tiket Bantuan.',
        action: { href: '/support/tickets/new', label: 'Buat Tiket Bantuan' },
      };
    default:
      return {
        title,
        state: 'current',
        detail:
          mosque.verification_status === 'rejected'
            ? 'Perbaiki data sesuai catatan Team Official, lalu ajukan verifikasi kembali.'
            : 'Isi alamat, titik lokasi, dan dokumen masjid, lalu ajukan verifikasi.',
        action: { href: '/mosque/profile', label: 'Lengkapi Profil' },
      };
  }
}

function campaignStep(verified: boolean, campaign: CampaignSummary | undefined): Step {
  const title = 'Ajukan kampanye Free WiFi';
  if (!verified) {
    return { title, state: 'locked', detail: 'Terbuka setelah masjid terverifikasi.' };
  }
  if (!campaign || CAMPAIGN_NEEDS_ACTION.has(campaign.status)) {
    return {
      title,
      state: 'current',
      detail:
        campaign?.status === 'changes_required'
          ? 'Kampanye perlu diperbaiki sesuai catatan Team Official, lalu ajukan kembali.'
          : 'Buat kampanye dengan foto masjid dan ajukan untuk ditinjau.',
      action: { href: '/mosque/campaigns', label: campaign ? 'Kelola Kampanye' : 'Ajukan Kampanye' },
    };
  }
  if (CAMPAIGN_IN_REVIEW.has(campaign.status)) {
    return {
      title,
      state: 'waiting',
      detail: 'Kampanye sedang ditinjau. Setelah terbit, warga bisa mulai mendaftar minat.',
    };
  }
  return { title, state: 'done', detail: 'Kampanye sudah terbit di halaman publik.' };
}

function interestStep(campaign: CampaignSummary | undefined): Step {
  const title = 'Pantau minat warga';
  if (!campaign || CAMPAIGN_NEEDS_ACTION.has(campaign.status) || CAMPAIGN_IN_REVIEW.has(campaign.status)) {
    return { title, state: 'locked', detail: 'Terbuka setelah kampanye terbit.' };
  }
  if (CAMPAIGN_COLLECTING.has(campaign.status)) {
    return {
      title,
      state: 'current',
      detail: `${campaign.valid_interest_count} dari ${campaign.target_interest_count} minat rumah tangga valid. Ajak jamaah mendaftar lewat halaman kampanye.`,
      action: { href: '/mosque/interests', label: 'Lihat Data Minat' },
    };
  }
  return {
    title,
    state: 'done',
    detail: 'Target minat tercapai. Pantau tahap instalasi di Status Layanan WiFi.',
    action: { href: '/mosque/services', label: 'Status Layanan WiFi' },
  };
}

const STATE_STYLE: Record<StepState, { badge: string; label: string }> = {
  done: { badge: 'bg-[#15803D] text-white', label: 'Selesai' },
  current: { badge: 'bg-[#1769C2] text-white', label: 'Langkah Anda' },
  waiting: { badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300', label: 'Menunggu' },
  locked: { badge: 'bg-slate-100 text-[#5B6474] dark:bg-slate-800 dark:text-slate-400', label: 'Belum terbuka' },
};

/** Step-by-step guide for mosque managers, derived from the mosque's verification and campaign status. */
export function MosqueWorkflowGuide({
  mosque,
  campaign,
}: {
  mosque: MosqueProfile;
  campaign: CampaignSummary | undefined;
}) {
  const steps = [
    profileStep(mosque),
    campaignStep(mosque.verification_status === 'verified', campaign),
    interestStep(campaign),
  ];
  const doneCount = steps.filter((s) => s.state === 'done').length;

  return (
    <section
      aria-labelledby="alur-kerja-title"
      className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="alur-kerja-title" className="text-sm font-extrabold text-[#102F60] dark:text-white">
          Alur Kerja Pengurus Masjid
        </h2>
        <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">
          {doneCount} dari {steps.length} langkah selesai
        </p>
      </div>

      <ol className="space-y-3">
        {steps.map((step, index) => {
          const style = STATE_STYLE[step.state];
          return (
            <li
              key={step.title}
              className={`rounded-2xl border p-3.5 sm:p-4 flex items-start gap-3 ${
                step.state === 'current'
                  ? 'border-[#1769C2] bg-sky-50 dark:bg-sky-950/30'
                  : 'border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${style.badge}`}
                aria-hidden="true"
              >
                {step.state === 'done' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : step.state === 'waiting' ? (
                  <Clock className="w-4 h-4" />
                ) : step.state === 'locked' ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  index + 1
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white">
                    Langkah {index + 1}: {step.title}
                  </p>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${style.badge}`}>{style.label}</span>
                </div>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">{step.detail}</p>
                {step.action && (
                  <Link
                    href={step.action.href}
                    className={`mt-1 min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center ${
                      step.state === 'current'
                        ? 'bg-[#15803D] hover:bg-emerald-800 text-white'
                        : 'border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {step.action.label} →
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
