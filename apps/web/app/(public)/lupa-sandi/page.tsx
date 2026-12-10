'use client';

import { AuthAlert, AuthCard, authInputClass, authPrimaryButton } from '@/components/auth/AuthCard';
import { passwordErrorMessage } from '@/lib/auth/errors';
import { requestPasswordRecovery, safeRedirectPath } from '@sejuta/api-client';
import { Loader2, Mail } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function RecoveryForm() {
  const searchParams = useSearchParams();
  const backTo = safeRedirectPath(searchParams.get('kembali'), '');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await requestPasswordRecovery(email.trim());
      setSent(result.message);
    } catch (err) {
      setError(passwordErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Lupa Kata Sandi" subtitle="Masukkan email akun Anda. Kami kirimkan tautan untuk membuat kata sandi baru.">
      {error && <AuthAlert tone="error">{error}</AuthAlert>}
      {sent ? (
        <AuthAlert tone="success">{sent} Periksa juga folder spam. Tautan hanya berlaku sebentar.</AuthAlert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="relative">
            <label htmlFor="recovery-email" className="sr-only">
              Email
            </label>
            <Mail className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="recovery-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className={authInputClass}
            />
          </div>
          <button type="submit" disabled={busy} className={authPrimaryButton}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Kirim Tautan
          </button>
        </form>
      )}
      {backTo && (
        <Link href={backTo} className="block text-center text-xs font-bold text-[#1769C2] hover:underline">
          Kembali ke halaman masuk
        </Link>
      )}
    </AuthCard>
  );
}

export default function LupaSandiPage() {
  return (
    <Suspense>
      <RecoveryForm />
    </Suspense>
  );
}
