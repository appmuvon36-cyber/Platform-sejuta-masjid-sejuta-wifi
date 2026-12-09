'use client';

import { apiErrorMessage } from '@/lib/api/messages';
import { useAuth } from '@/lib/auth/AuthContext';
import { authErrorMessage } from '@/lib/auth/errors';
import { createAccount } from '@sejuta/api-client';
import { AlertCircle, Loader2, MailCheck } from 'lucide-react';
import { useState } from 'react';

const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm';
const LABEL_CLASS = 'block text-xs font-bold mb-1';

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

/**
 * Create an account (Supabase email confirmation) or sign in to an existing
 * one, before an organization registration. Shared by the mosque, ISP and sponsor
 * registration flows.
 */
export function AccountStep({
  redirectTo,
  emailLabel,
  createLabel,
  continueHint,
}: {
  redirectTo: string;
  emailLabel: string;
  createLabel: string;
  continueHint: string;
}) {
  const { login } = useAuth();
  const [mode, setMode] = useState<'create' | 'login'>('create');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'create' && password !== confirmation) {
      setError('Konfirmasi kata sandi tidak sama dengan kata sandi.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'create') {
        await createAccount({
          display_name: name.trim(),
          email: email.trim(),
          password,
          password_confirmation: confirmation,
        });
        setSent(true);
        setMode('login');
      } else {
        await login({ email: email.trim(), password, redirectTo });
      }
      setPassword('');
      setConfirmation('');
    } catch (err) {
      setError(mode === 'create' ? apiErrorMessage(err) : authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]">
        {(
          [
            { key: 'create', label: 'Buat Akun' },
            { key: 'login', label: 'Sudah Punya Akun' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={mode === tab.key}
            onClick={() => {
              setMode(tab.key);
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-bold ${mode === tab.key ? 'bg-[#102F60] text-white' : 'text-[#5B6474]'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {sent && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Jika email dapat didaftarkan, tautan konfirmasi telah dikirim. Konfirmasi email Anda, lalu masuk di bawah ini untuk {continueHint}.</span>
        </div>
      )}
      {error && <ErrorBox message={error} />}

      {mode === 'create' && (
        <div>
          <label htmlFor="account-name" className={LABEL_CLASS}>
            Nama Lengkap *
          </label>
          <input
            id="account-name"
            type="text"
            required
            autoComplete="name"
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      )}
      <div>
        <label htmlFor="account-email" className={LABEL_CLASS}>
          {emailLabel}
        </label>
        <input
          id="account-email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label htmlFor="account-password" className={LABEL_CLASS}>
          Kata Sandi *
        </label>
        <input
          id="account-password"
          type="password"
          required
          minLength={mode === 'create' ? 10 : 1}
          maxLength={128}
          autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={INPUT_CLASS}
        />
        {mode === 'create' && <p className="text-[11px] text-[#5B6474] mt-1">Minimal 10 karakter.</p>}
      </div>
      {mode === 'create' && (
        <div>
          <label htmlFor="account-password-confirmation" className={LABEL_CLASS}>
            Konfirmasi Kata Sandi *
          </label>
          <input
            id="account-password-confirmation"
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            aria-invalid={confirmation.length > 0 && confirmation !== password}
            className={INPUT_CLASS}
          />
          {confirmation.length > 0 && confirmation !== password && (
            <p className="text-[11px] text-red-600 mt-1">Konfirmasi belum sama dengan kata sandi.</p>
          )}
        </div>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {mode === 'create' ? createLabel : 'Masuk & Lanjutkan'}
      </button>
    </form>
  );
}
