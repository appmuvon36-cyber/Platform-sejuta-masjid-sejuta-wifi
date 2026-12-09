'use client';

import { FormError, inputClass, secondaryButton } from '@/components/portal/Controls';
import { apiErrorMessage } from '@/lib/api/messages';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { updateMyProfile } from '@sejuta/api-client';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';

/** The signed-in user changes the name shown across the portals. */
export function ProfileNameForm() {
  const { me, reload } = useAuth();
  const { showToast } = useApp();
  const current = me?.actor.display_name ?? '';
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unchanged = name.trim() === current;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await updateMyProfile({ display_name: name.trim() });
      await reload();
      showToast('Nama berhasil diperbarui.');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="profile-name" className="block text-xs font-bold text-[#102F60] dark:text-white">
        Nama Lengkap
      </label>
      <div className="flex gap-2">
        <input
          id="profile-name"
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={busy || unchanged} className={secondaryButton}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Simpan
        </button>
      </div>
      <FormError message={error} />
    </form>
  );
}
