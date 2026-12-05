'use client';

import type {
  CampaignStatus,
  InterestStatus,
  IspAssignedLead,
  IspJobStatus,
  IspVerificationStatus,
  MosqueVerificationStatus,
  WifiServiceStatus,
} from '@/packages/schemas';
import { AlertCircle, CheckCircle2, Clock, ShieldCheck, Wifi, XCircle } from 'lucide-react';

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
    TARGET_REACHED: { label: 'Target Tercapai (25)', tone: 'blue' },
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

export function InterestStatusBadge({ status }: { status: InterestStatus }) {
  const map: Record<InterestStatus, { label: string; tone: BadgeTone }> = {
    MINAT_DITERIMA: { label: 'Menunggu Verifikasi', tone: 'amber' },
    VERIFIKASI_DATA: { label: 'Proses Verifikasi', tone: 'blue' },
    TERVERIFIKASI: { label: 'Terverifikasi', tone: 'emerald' },
    MENUNGGU_TARGET: { label: 'Menunggu Target 25', tone: 'amber' },
    PENUGASAN_ISP: { label: 'Penugasan ISP', tone: 'blue' },
    PENJADWALAN_INSTALASI: { label: 'Jadwal Instalasi', tone: 'blue' },
    AKTIF: { label: 'Layanan Aktif', tone: 'emerald' },
    DITARIK_PEMOHON: { label: 'Ditarik Pemohon', tone: 'slate' },
    DITOLAK: { label: 'Tidak Memenuhi Syarat', tone: 'red' },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      {cfg.tone === 'emerald' ? (
        <CheckCircle2 className="w-3.5 h-3.5" />
      ) : cfg.tone === 'red' ? (
        <XCircle className="w-3.5 h-3.5" />
      ) : (
        <AlertCircle className="w-3.5 h-3.5" />
      )}
      {cfg.label}
    </span>
  );
}

export function WifiServiceStatusBadge({ status }: { status: WifiServiceStatus }) {
  const map: Record<WifiServiceStatus, { label: string; tone: BadgeTone }> = {
    PENDING_FUNDING: { label: 'Menunggu Target & Pendanaan', tone: 'amber' },
    CONTRACTED: { label: 'Validasi Kontrak ISP', tone: 'blue' },
    SCHEDULED: { label: 'Jadwal Instalasi Ditetapkan', tone: 'blue' },
    INSTALLED: { label: 'Terpasang (Verifikasi Bukti)', tone: 'amber' },
    ACTIVATION_PENDING: { label: 'Menunggu Aktivasi', tone: 'amber' },
    ACTIVE: { label: 'WiFi Aktif (12 Bulan)', tone: 'emerald' },
    RENEWAL_DUE: { label: 'Perlu Perpanjangan', tone: 'amber' },
    EXPIRED: { label: 'Masa Layanan Berakhir', tone: 'slate' },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      <Wifi className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}

export function IspVerificationBadge({ status }: { status: IspVerificationStatus }) {
  const map: Record<IspVerificationStatus, { label: string; tone: BadgeTone }> = {
    DRAFT: { label: 'Draf Pendaftaran', tone: 'slate' },
    UNDER_REVIEW: { label: 'Menunggu Verifikasi (3x24 Jam)', tone: 'amber' },
    APPROVED: { label: 'Mitra ISP Terverifikasi', tone: 'emerald' },
    CHANGES_REQUIRED: { label: 'Perlu Perbaikan Dokumen', tone: 'amber' },
    REJECTED: { label: 'Pendaftaran Ditolak', tone: 'red' },
    SUSPENDED: { label: 'Ditangguhkan', tone: 'red' },
  };
  const cfg = map[status] ?? { label: status, tone: 'slate' as BadgeTone };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      {cfg.label}
    </span>
  );
}

export function IspJobStatusBadge({ status }: { status: IspJobStatus }) {
  const map: Record<IspJobStatus, { label: string; tone: BadgeTone }> = {
    BARU: { label: 'Baru', tone: 'amber' },
    BERJALAN: { label: 'Berjalan', tone: 'emerald' },
    SELESAI: { label: 'Selesai', tone: 'blue' },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      {status === 'SELESAI' ? (
        <CheckCircle2 className="w-3.5 h-3.5" />
      ) : (
        <Clock className="w-3.5 h-3.5" />
      )}
      {cfg.label}
    </span>
  );
}

export function IspLeadCoverageBadge({
  coverage,
}: {
  coverage: IspAssignedLead['coverageResult'];
}) {
  const map: Record<IspAssignedLead['coverageResult'], { label: string; tone: BadgeTone }> = {
    MENUNGGU: { label: 'Belum Dicek', tone: 'amber' },
    LAYAK_FIBER: { label: 'Layak Fiber', tone: 'emerald' },
    COVERAGE_TERBATAS: { label: 'Coverage Terbatas', tone: 'blue' },
    TIDAK_TERJANGKAU: { label: 'Tidak Terjangkau', tone: 'red' },
  };
  const cfg = map[coverage];
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${TONE_CLASSES[cfg.tone]}`}>
      {cfg.label}
    </span>
  );
}
