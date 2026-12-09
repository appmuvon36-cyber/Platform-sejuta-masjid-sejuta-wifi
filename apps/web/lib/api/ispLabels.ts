import type { IspJobView, PartnerApplicationReceipt } from '@sejuta/api-client';

export const JOB_STATUS: Record<IspJobView['status'], string> = {
  assigned: 'Menunggu respons',
  accepted: 'Diterima',
  declined: 'Ditolak',
  scheduled: 'Terjadwal',
  in_progress: 'Dalam pengerjaan',
  completion_submitted: 'Menunggu verifikasi',
  returned: 'Perlu perbaikan',
  verified: 'Terverifikasi',
  cancelled: 'Dibatalkan',
  expired: 'Kedaluwarsa',
};

export const PARTNER_APPLICATION_STATUS: Record<PartnerApplicationReceipt['application_status'], string> = {
  draft: 'Draft',
  submitted: 'Terkirim',
  under_review: 'Sedang Ditinjau',
  changes_required: 'Memerlukan Perbaikan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  suspended: 'Ditangguhkan',
  terminated: 'Diakhiri',
};

/** Jobs the ISP still has to act on, by stage. */
export const OPEN_JOB: IspJobView['status'][] = ['assigned', 'accepted', 'scheduled', 'in_progress', 'returned'];

export const PARTNER_DOCUMENT_TYPE: Record<string, string> = {
  deed_of_establishment: 'Akta Pendirian',
  business_license: 'NIB / Izin Usaha',
  telecom_license: 'Izin Penyelenggaraan Telekomunikasi',
  tax_registration: 'NPWP Badan',
  director_identity: 'Identitas Direktur',
  data_processing_agreement: 'Perjanjian Pemrosesan Data',
  sla_document: 'Dokumen SLA',
  other: 'Dokumen Lain',
};

export const DOCUMENT_SCAN: Record<string, string> = {
  pending: 'Dipindai',
  clean: 'Bersih',
  infected: 'Terdeteksi malware',
  failed: 'Gagal dipindai',
};

export const DOCUMENT_REVIEW: Record<string, string> = {
  pending: 'Menunggu tinjauan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  expired: 'Kedaluwarsa',
};
