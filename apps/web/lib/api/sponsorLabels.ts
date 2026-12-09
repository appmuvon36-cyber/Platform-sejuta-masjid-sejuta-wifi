import type { Tone } from '@/components/portal/Controls';

type Labelled = Record<string, { label: string; tone: Tone }>;

export const APPLICATION_STATUS: Labelled = {
  submitted: { label: 'Diajukan', tone: 'blue' },
  under_review: { label: 'Ditinjau', tone: 'amber' },
  accepted: { label: 'Diterima', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  withdrawn: { label: 'Ditarik', tone: 'slate' },
};

export const SPONSOR_VERIFICATION: Labelled = {
  pending: { label: 'Menunggu Verifikasi', tone: 'amber' },
  verified: { label: 'Terverifikasi', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  suspended: { label: 'Ditangguhkan', tone: 'red' },
};

export const AGREEMENT_STATUS: Labelled = {
  draft: { label: 'Draf', tone: 'amber' },
  active: { label: 'Aktif', tone: 'green' },
  completed: { label: 'Selesai', tone: 'blue' },
  terminated: { label: 'Diakhiri', tone: 'slate' },
};

export const PAYMENT_STATUS: Labelled = {
  unpaid: { label: 'Belum Dibayar', tone: 'red' },
  partial: { label: 'Dibayar Sebagian', tone: 'amber' },
  paid: { label: 'Lunas', tone: 'green' },
};

export const ALLOCATION_STATUS: Labelled = {
  proposed: { label: 'Diusulkan', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  released: { label: 'Dilepas', tone: 'slate' },
};

export const REPORT_STATUS: Labelled = {
  draft: { label: 'Draf', tone: 'amber' },
  published: { label: 'Terbit', tone: 'green' },
  withdrawn: { label: 'Ditarik', tone: 'slate' },
};

export const ORGANIZATION_KIND: Record<string, string> = {
  company: 'Perusahaan',
  foundation: 'Yayasan',
  government: 'Instansi Pemerintah',
  community: 'Komunitas',
  individual: 'Perorangan',
};

export const PROGRAM_TYPE: Record<string, string> = {
  mosque_wifi: 'WiFi Masjid',
  service_renewal: 'Perpanjangan Layanan',
  regional_program: 'Program Wilayah',
  general_support: 'Dukungan Umum',
};

export const ALLOCATION_PURPOSE: Record<string, string> = {
  installation: 'Instalasi',
  service_period: 'Periode Layanan',
  renewal: 'Perpanjangan',
  equipment: 'Perangkat',
  program_operations: 'Operasional Program',
};

export const RISK_STATUS: Record<string, string> = {
  unassessed: 'Belum Dinilai',
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
};

export const AD_STATUS: Labelled = {
  draft: { label: 'Draf', tone: 'slate' },
  in_review: { label: 'Ditinjau', tone: 'amber' },
  changes_required: { label: 'Perlu Perbaikan', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'blue' },
  published: { label: 'Tayang', tone: 'green' },
  paused: { label: 'Dijeda', tone: 'amber' },
  completed: { label: 'Selesai', tone: 'slate' },
  rejected: { label: 'Ditolak', tone: 'red' },
};

export const AD_OBJECTIVE: Record<string, string> = {
  awareness: 'Kesadaran Merek',
  traffic: 'Kunjungan Situs',
  announcement: 'Pengumuman',
};

export const PAGE_CONTEXT: Record<string, string> = {
  public_home: 'Beranda Publik',
  public_campaign_list: 'Daftar Kampanye',
  public_campaign_detail: 'Detail Kampanye',
  public_mosque_detail: 'Detail Masjid',
  public_articles: 'Artikel',
};

export const PLACEMENT_FORMAT: Record<string, string> = {
  banner: 'Banner',
  card: 'Kartu',
  native: 'Native',
};

export const SERVICE_STATUS: Labelled = {
  pending_funding: { label: 'Menunggu Pendanaan', tone: 'amber' },
  contracted: { label: 'Terkontrak', tone: 'blue' },
  scheduled: { label: 'Terjadwal', tone: 'blue' },
  installed: { label: 'Terpasang', tone: 'blue' },
  activation_pending: { label: 'Menunggu Aktivasi', tone: 'amber' },
  active: { label: 'Aktif', tone: 'green' },
  renewal_due: { label: 'Perlu Perpanjangan', tone: 'amber' },
  renewed: { label: 'Diperpanjang', tone: 'green' },
  suspended: { label: 'Ditangguhkan', tone: 'red' },
  expired: { label: 'Berakhir', tone: 'slate' },
};
