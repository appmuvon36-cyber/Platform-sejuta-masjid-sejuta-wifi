import type { Tone } from '@/components/portal/Controls';
import type { LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import type { InterestSubmission } from '@sejuta/api-client';

/** Geographic centre of Indonesia, used only until a better map centre is known. */
export const INDONESIA_CENTER: LatLngPoint = { lat: -2.548926, lng: 118.014863 };

export const CONNECTIVITY_NEEDS: { value: InterestSubmission['connectivity_need']; label: string }[] = [
  { value: 'home_internet', label: 'Internet rumah keluarga' },
  { value: 'education', label: 'Belajar / sekolah daring' },
  { value: 'work_from_home', label: 'Bekerja dari rumah' },
  { value: 'small_business', label: 'Usaha kecil di rumah' },
];

export const CONTACT_CHANNELS: { value: InterestSubmission['preferred_contact_channel']; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'phone_call', label: 'Telepon' },
  { value: 'sms', label: 'SMS' },
];

export const INTEREST_STATUS: Record<string, { label: string; tone: Tone }> = {
  submitted: { label: 'Diterima', tone: 'blue' },
  valid: { label: 'Valid, belum dihubungi', tone: 'amber' },
  contacted: { label: 'Sudah dihubungi', tone: 'blue' },
  converted: { label: 'Berlangganan', tone: 'green' },
  closed: { label: 'Selesai', tone: 'slate' },
  invalid: { label: 'Tidak memenuhi syarat', tone: 'red' },
  withdrawn: { label: 'Ditarik / dihapus', tone: 'slate' },
};

export const CAPTURE_CHANNEL: Record<string, string> = {
  web: 'Formulir web',
  pwa: 'Aplikasi',
  assisted: 'Diinput tim platform',
};

/** Reason codes the platform team picks when marking an interest invalid. */
export const INVALID_REASONS: { code: string; label: string }[] = [
  { code: 'UNREACHABLE', label: 'Tidak dapat dihubungi' },
  { code: 'WRONG_NUMBER', label: 'Nomor salah' },
  { code: 'OUTSIDE_AREA', label: 'Di luar area layanan' },
  { code: 'NOT_INTERESTED', label: 'Tidak berminat lagi' },
  { code: 'DUPLICATE_HOUSEHOLD', label: 'Rumah tangga ganda' },
];

/** wa.me link for an Indonesian number typed as digits (08…, 8…, 62…). */
export function whatsappUrl(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const international = digits.startsWith('62') ? digits : digits.startsWith('0') ? `62${digits.slice(1)}` : digits.startsWith('8') ? `62${digits}` : digits;
  return `https://wa.me/${international}`;
}
