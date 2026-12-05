import type { Tone } from '@/components/portal/Controls';

export const TICKET_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: 'Terbuka', tone: 'blue' },
  in_progress: { label: 'Diproses', tone: 'amber' },
  waiting_requester: { label: 'Menunggu Pemohon', tone: 'amber' },
  resolved: { label: 'Terselesaikan', tone: 'green' },
  closed: { label: 'Ditutup', tone: 'slate' },
};

export const TICKET_PRIORITY: Record<string, { label: string; tone: Tone }> = {
  low: { label: 'Rendah', tone: 'slate' },
  normal: { label: 'Normal', tone: 'blue' },
  high: { label: 'Tinggi', tone: 'amber' },
  urgent: { label: 'Mendesak', tone: 'red' },
};

export const TICKET_CATEGORIES: { value: string; label: string }[] = [
  { value: 'account', label: 'Akun & Login' },
  { value: 'campaign', label: 'Kampanye Masjid' },
  { value: 'household_interest', label: 'Pendaftaran Minat Warga' },
  { value: 'isp_job', label: 'Pekerjaan ISP' },
  { value: 'service', label: 'Layanan WiFi' },
  { value: 'sponsorship', label: 'Sponsorship' },
  { value: 'finance', label: 'Keuangan' },
  { value: 'privacy', label: 'Privasi & Data Pribadi' },
  { value: 'technical', label: 'Kendala Teknis' },
  { value: 'feedback', label: 'Saran & Masukan' },
  { value: 'other', label: 'Lainnya' },
];

export function ticketCategoryLabel(value: string): string {
  return TICKET_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export const ARTICLE_KIND: Record<string, string> = {
  faq: 'FAQ',
  guide: 'Panduan',
  announcement: 'Pengumuman',
};

export const ARTICLE_TOPIC: Record<string, string> = {
  program: 'Program',
  household: 'Warga',
  mosque: 'Masjid',
  isp: 'ISP',
  sponsor: 'Sponsor',
  account: 'Akun',
  privacy: 'Privasi',
  technical: 'Teknis',
  maintenance: 'Pemeliharaan',
};

export const ARTICLE_AUDIENCE: Record<string, string> = {
  public: 'Publik',
  mosque: 'Pengurus Masjid',
  isp: 'Mitra ISP',
  sponsor: 'Sponsor',
};
