import type { Tone } from '@/components/portal/Controls';
import type { MosqueDocumentType } from '@sejuta/api-client';

type Labelled = Record<string, { label: string; tone: Tone }>;

export const MOSQUE_VERIFICATION: Labelled = {
  draft: { label: 'Draf', tone: 'slate' },
  submitted: { label: 'Diajukan', tone: 'blue' },
  under_review: { label: 'Dalam Peninjauan', tone: 'amber' },
  verified: { label: 'Terverifikasi', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  suspended: { label: 'Ditangguhkan', tone: 'red' },
};

export const REGION_STATUS: Labelled = {
  draft: { label: 'Draf', tone: 'slate' },
  published: { label: 'Aktif', tone: 'green' },
  archived: { label: 'Diarsipkan', tone: 'red' },
};

export const DOCUMENT_REVIEW: Labelled = {
  pending: { label: 'Menunggu Tinjauan', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
};

export const DOCUMENT_SCAN: Labelled = {
  pending: { label: 'Menunggu Pemindaian', tone: 'amber' },
  clean: { label: 'Aman', tone: 'green' },
  infected: { label: 'Terinfeksi', tone: 'red' },
  failed: { label: 'Pemindaian Gagal', tone: 'red' },
};

export const DOCUMENT_TYPE_LABELS: Record<MosqueDocumentType, string> = {
  registration_certificate: 'Akta / Tanda Daftar Masjid',
  takmir_decree: 'SK Pengurus (Takmir/DKM)',
  land_certificate: 'Sertifikat / Bukti Status Tanah',
  domicile_letter: 'Surat Keterangan Domisili',
  chairperson_identity: 'Identitas Ketua Pengurus',
  other: 'Dokumen Pendukung Lainnya',
};

/** Badge tone of a campaign status in the review console. */
export function campaignTone(status: string): Tone {
  if (['approved', 'published', 'collecting', 'target_reached', 'active', 'renewed'].includes(status)) return 'green';
  if (['under_review', 'changes_required', 'paused'].includes(status)) return 'amber';
  if (['rejected', 'cancelled', 'expired'].includes(status)) return 'red';
  if (status === 'draft') return 'slate';
  return 'blue';
}
