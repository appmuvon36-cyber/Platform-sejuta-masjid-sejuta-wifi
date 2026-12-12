'use client';

import { FormError, inputClass, secondaryButton } from '@/components/portal/Controls';
import { apiErrorMessage } from '@/lib/api/messages';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { updateMyPhone } from '@sejuta/api-client';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';

const PHONE = /^[0-9]{8,15}$/;

/**
 * The signed-in user's own phone number: digits only, no OTP (decision
 * 2026-12-05). Mosque managers must fill it so the official team can follow
 * up their registration, campaign and installation.
 */
export function ProfilePhoneForm({ submitLabel = 'Simpan' }: { submitLabel?: string }) {
  const { me, reload } = useAuth();
  const { showToast } = useApp();
  const current = me?.actor.phone_number ?? '';
  const [phone, setPhone] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unchanged = phone === current;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!PHONE.test(phone)) {
      setError('Nomor telepon hanya angka, 8 sampai 15 digit (contoh 081234567890).');
      return;
    }
    setBusy(true);
    try {
      await updateMyPhone({ phone_number: phone });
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
        <button type="submit" disabled={busy || unchanged} className={secondaryButton}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Hanya angka, tanpa kode verifikasi.</p>
      <FormError message={error} />
    </form>
  );
}
