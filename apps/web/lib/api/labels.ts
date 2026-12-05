import type { AreaView } from '@sejuta/api-client';
import type { CampaignStatus, MosqueVerificationStatus } from '@sejuta/schemas';

/** "Kel. X, Kec. Y, Kota Z" from the official area names, most specific first. */
export function areaLabel(area: AreaView | null | undefined, depth: 'village' | 'district' | 'city' = 'district'): string {
  if (!area) return '';
  const parts: string[] = [];
  if (depth === 'village' && area.village_name) parts.push(`Kel. ${area.village_name}`);
  if (depth !== 'city' && area.district_name) parts.push(`Kec. ${area.district_name}`);
  if (area.city_name) parts.push(area.city_name);
  if (area.province_name) parts.push(area.province_name);
  return parts.join(', ');
}

/** Database campaign status (lower snake case) to the shared badge's status. */
export function campaignBadgeStatus(status: string): CampaignStatus {
  return status.toUpperCase() as CampaignStatus;
}

const CAMPAIGN_LABELS: Record<string, string> = {
  draft: 'Draf',
  under_review: 'Dalam Tinjauan',
  changes_required: 'Perlu Perbaikan',
  approved: 'Disetujui',
  published: 'Terbit',
  collecting: 'Mengumpulkan Minat',
  paused: 'Dijeda',
  target_reached: 'Target Tercapai',
  isp_validation: 'Validasi ISP',
  customer_confirmation: 'Konfirmasi Warga',
  installation: 'Tahap Instalasi',
  activation_pending: 'Siap Aktivasi',
  active: 'Free WiFi Aktif',
  renewal_review: 'Tinjauan Perpanjangan',
  renewed: 'Diperpanjang',
  expired: 'Masa Layanan Selesai',
  cancelled: 'Dibatalkan',
  rejected: 'Ditolak',
};

export function campaignStatusLabel(status: string): string {
  return CAMPAIGN_LABELS[status] ?? status;
}

/** Database mosque verification status to the shared badge's status. */
export function mosqueBadgeStatus(status: string): MosqueVerificationStatus {
  switch (status) {
    case 'verified':
      return 'APPROVED';
    case 'submitted':
    case 'under_review':
      return 'UNDER_REVIEW';
    case 'rejected':
    case 'suspended':
      return 'REJECTED';
    default:
      return 'DRAFT';
  }
}

const INTEREST_LABELS: Record<string, string> = {
  submitted: 'Diterima',
  valid: 'Valid & Terhitung',
  invalid: 'Tidak Memenuhi Syarat',
  withdrawn: 'Ditarik Pemohon',
  referred: 'Diteruskan ke ISP Mitra',
  converted: 'Berlangganan',
  closed: 'Selesai',
};

export function interestStatusLabel(status: string): string {
  return INTEREST_LABELS[status] ?? status;
}

export const MOSQUE_TYPE_LABELS: Record<string, string> = {
  masjid_negara: 'Masjid Negara',
  masjid_nasional: 'Masjid Nasional',
  masjid_raya: 'Masjid Raya',
  masjid_agung: 'Masjid Agung',
  masjid_besar: 'Masjid Besar',
  masjid_jami: 'Masjid Jami',
  masjid_bersejarah: 'Masjid Bersejarah',
  masjid_tempat_publik: 'Masjid di Tempat Publik',
  musala: 'Musala',
};

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value));
}
