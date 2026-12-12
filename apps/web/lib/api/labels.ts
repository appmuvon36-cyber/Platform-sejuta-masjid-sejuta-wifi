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
  contacted: 'Sudah Dihubungi Tim Platform',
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

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

/** API amounts are decimal strings; format them without float rounding of the cents. */
export function formatRupiah(value: string | number | null | undefined, currency = 'IDR'): string {
  if (value === null || value === undefined || value === '') return '-';
  const text = typeof value === 'number' ? value.toFixed(2) : value;
  const negative = text.startsWith('-');
  const [whole, cents = ''] = text.replace('-', '').split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fraction = cents.replace(/0+$/, '');
  const prefix = currency === 'IDR' ? 'Rp' : `${currency} `;
  return `${negative ? '-' : ''}${prefix}${grouped}${fraction ? `,${fraction.padEnd(2, '0')}` : ''}`;
}

/** Today in the browser's time zone as an ISO date (yyyy-mm-dd) for date inputs. */
export function todayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/** A rupiah amount typed by a person ("1.500.000" or "1500000,50") as an API decimal string. */
export function parseRupiahInput(text: string): string {
  const cleaned = text.replace(/[^0-9,]/g, '');
  const [whole, cents = ''] = cleaned.split(',');
  return cents ? `${whole}.${cents.slice(0, 2)}` : whole;
}

/** Compact rupiah for chart axes: 1,2 M / 350 jt / 12 rb. */
export function formatRupiahShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e12) return `${(value / 1e12).toLocaleString('id-ID', { maximumFractionDigits: 1 })} T`;
  if (abs >= 1e9) return `${(value / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (abs >= 1e6) return `${(value / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1e3) return `${(value / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return value.toLocaleString('id-ID');
}

/** An ISO timestamp as the value of a `datetime-local` input, in the browser's time zone. */
export function toLocalInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
