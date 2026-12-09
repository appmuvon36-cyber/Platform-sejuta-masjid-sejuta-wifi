'use client';

import type { CampaignStatus, MosqueVerificationStatus } from '@sejuta/schemas';
import { Clock, ShieldCheck, Wifi } from 'lucide-react';

type BadgeTone = 'emerald' | 'blue' | 'amber' | 'red' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  blue: 'bg-sky-50 text-[#102F60] border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  red: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const map: Record<CampaignStatus, { label: string; tone: BadgeTone }> = {
    DRAFT: { label: 'Draf', tone: 'slate' },
    UNDER_REVIEW: { label: 'Dalam Tinjauan', tone: 'amber' },
    APPROVED: { label: 'Disetujui', tone: 'blue' },
    PUBLISHED: { label: 'Terbit', tone: 'blue' },
    COLLECTING: { label: 'Tahap Kampanye', tone: 'amber' },
    TARGET_REACHED: { label: 'Target Tercapai (20)', tone: 'blue' },
    ISP_VALIDATION: { label: 'Validasi ISP', tone: 'blue' },
    CUSTOMER_CONFIRMATION: { label: 'Konfirmasi Warga', tone: 'blue' },
    INSTALLATION: { label: 'Tahap Instalasi', tone: 'blue' },
    ACTIVATION_PENDING: { label: 'Siap Aktivasi', tone: 'amber' },
    ACTIVE: { label: 'Free WiFi Aktif', tone: 'emerald' },
    RENEWAL_REVIEW: { label: 'Tinjauan Perpanjangan', tone: 'amber' },
    RENEWED: { label: 'Diperpanjang', tone: 'emerald' },
    EXPIRED: { label: 'Masa Layanan Selesai', tone: 'slate' },
    PAUSED: { label: 'Dijeda', tone: 'slate' },
    CANCELLED: { label: 'Dibatalkan', tone: 'red' },
  };
  const cfg = map[status] ?? { label: status, tone: 'slate' as BadgeTone };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      {status === 'ACTIVE' ? <Wifi className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
      {cfg.label}
    </span>
  );
}

export function MosqueVerificationBadge({ status }: { status: MosqueVerificationStatus }) {
  const map: Record<MosqueVerificationStatus, { label: string; tone: BadgeTone }> = {
    DRAFT: { label: 'Draf', tone: 'slate' },
    UNDER_REVIEW: { label: 'Menunggu Verifikasi', tone: 'amber' },
    APPROVED: { label: 'Terdaftar & Terverifikasi', tone: 'emerald' },
    CHANGES_REQUIRED: { label: 'Perlu Perbaikan', tone: 'amber' },
    REJECTED: { label: 'Ditolak', tone: 'red' },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      <ShieldCheck className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}
