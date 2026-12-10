'use client';

import { AuthAlert, AuthCard, authInputClass, authPrimaryButton } from '@/components/auth/AuthCard';
import { passwordErrorMessage } from '@/lib/auth/errors';
import { resetPassword } from '@sejuta/api-client';
import { Loader2, Lock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

type LinkState = { kind: 'ready'; token: string } | { kind: 'invalid' };

function readRecoveryLink(): LinkState {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('access_token');
  return token && params.get('type') === 'recovery' ? { kind: 'ready', token } : { kind: 'invalid' };
}

/**
 * Form behind the recovery email link. Supabase puts the one-time recovery
 * token in the URL fragment, which never reaches any server log; it is read on
 * first render (client only), removed from the address bar, and sent only to
 * the API.
 */
export default function ResetPasswordForm() {
  const [link] = useState<LinkState>(readRecoveryLink);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (link.kind !== 'ready') return;
    if (password !== confirmation) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await resetPassword({ recoveryToken: link.token, password, passwordConfirmation: confirmation });
      setPassword('');
      setConfirmation('');
      setDone(result.message);
    } catch (err) {
      setError(passwordErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Atur Ulang Kata Sandi" subtitle="Buat kata sandi baru minimal 10 karakter. Semua sesi lama akan diakhiri.">
      {error && <AuthAlert tone="error">{error}</AuthAlert>}
      {link.kind === 'invalid' ? (
        <div className="space-y-3">
          <AuthAlert tone="error">Tautan atur ulang tidak berlaku atau sudah kedaluwarsa.</AuthAlert>
          <Link href="/lupa-sandi" className={authPrimaryButton}>
            Minta Tautan Baru
          </Link>
        </div>
      ) : done ? (
        <AuthAlert tone="success">{done}</AuthAlert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {[
            { id: 'new-password', label: 'Kata sandi baru', value: password, set: setPassword },
            { id: 'new-password-confirmation', label: 'Ulangi kata sandi baru', value: confirmation, set: setConfirmation },
          ].map((f) => (
            <div key={f.id} className="relative">
              <label htmlFor={f.id} className="sr-only">
                {f.label}
              </label>
              <Lock className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id={f.id}
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                maxLength={128}
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
                placeholder={f.label}
                className={authInputClass}
              />
            </div>
          ))}
          <button type="submit" disabled={busy} className={authPrimaryButton}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Simpan Kata Sandi Baru
          </button>
        </form>
      )}
    </AuthCard>
  );
}
