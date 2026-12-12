'use client';

import { MosqueManagerNoticeDialog } from '@/components/content/PolicyDialogs';
import { FormError, inputClass, secondaryButton } from '@/components/portal/Controls';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { getMosqueManagerPrivacyNotice, updateMyPhone } from '@sejuta/api-client';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';

const PHONE = /^[0-9]{8,15}$/;

/**
 * The signed-in user's own phone number: digits only, no OTP (decision
 * 2026-12-05). Mosque managers must fill it so the official team can follow
 * up their registration, campaign and installation. The mosque manager
 * privacy notice is shown beside the field and its version is recorded with
 * the change (ADR 0013).
 */
export function ProfilePhoneForm({ submitLabel = 'Simpan' }: { submitLabel?: string }) {
  const { me, reload } = useAuth();
  const { showToast } = useApp();
  const current = me?.actor.phone_number ?? '';
  const [phone, setPhone] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNotice, setShowNotice] = useState(false);
  const notice = useResource((signal) => getMosqueManagerPrivacyNotice(signal), []);
  const unchanged = phone === current;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!PHONE.test(phone)) {
      setError('Nomor telepon hanya angka, 8 sampai 15 digit (contoh 081234567890).');
      return;
    }
    if (!notice.data) {
      setError(notice.error ? apiErrorMessage(notice.error) : 'Pemberitahuan privasi masih dimuat. Coba lagi sebentar.');
      return;
    }
    setBusy(true);
    try {
      await updateMyPhone({ phone_number: phone, privacy_notice_version: notice.data.version });
      await reload();
      showToast('Nomor telepon tersimpan.');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="profile-phone" className="block text-xs font-bold text-[#102F60] dark:text-white">
        Nomor Telepon / WhatsApp Pengurus *
      </label>
      <div className="flex gap-2">
        <input
          id="profile-phone"
          required
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          pattern="[0-9]{8,15}"
          maxLength={15}
          placeholder="081234567890"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          className={`${inputClass} tabular-nums`}
        />
        <button type="submit" disabled={busy || unchanged || !notice.data} className={secondaryButton}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
      <p className="text-[11px] text-[#5B6474] dark:text-slate-400 leading-relaxed">
        Hanya angka, tanpa kode verifikasi. Nomor ini hanya dilihat Team Official Sejuta Masjid Sejuta Wifi, sesuai{' '}
        <button
          type="button"
          onClick={() => setShowNotice(true)}
          className="font-bold text-[#15803D] underline underline-offset-2"
        >
          Pemberitahuan Privasi Pengurus Masjid{notice.data ? ` v${notice.data.version}` : ''}
        </button>
        .
      </p>
      <FormError message={error ?? (notice.error ? apiErrorMessage(notice.error) : null)} />
      {showNotice && <MosqueManagerNoticeDialog onClose={() => setShowNotice(false)} />}
    </form>
  );
}
