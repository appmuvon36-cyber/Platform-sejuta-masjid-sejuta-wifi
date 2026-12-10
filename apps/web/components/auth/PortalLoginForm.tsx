'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { authErrorMessage } from '@/lib/auth/errors';
import { mfaPending, PORTALS, portalAccess, type PortalKey } from '@/lib/auth/portals';
import {
  enrollTotpFactor,
  getStepUpState,
  safeRedirectPath,
  startStepUpChallenge,
  verifyStepUp,
  type EnrollView,
} from '@sejuta/api-client';
import { Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';

type MfaPhase =
  | { kind: 'loading' }
  | { kind: 'enroll'; enrollment: EnrollView; challengeId: string }
  | { kind: 'verify'; factorId: string; challengeId: string };

const inputClass =
  'w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm';

/**
 * Real sign-in for every portal: email + password against Supabase Auth via the
 * API (HttpOnly cookie session), followed by TOTP enrollment/verification when
 * the account holds a role that requires MFA.
 */
export function PortalLoginForm({
  portal,
  title,
  subtitle,
  registerLink,
}: {
  portal: PortalKey;
  title: string;
  subtitle: string;
  registerLink?: { href: string; label: string };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, me, login, applySession } = useAuth();
  const rule = PORTALS[portal];
  const destination = safeRedirectPath(searchParams.get('next'), rule.homePath);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mfa, setMfa] = useState<MfaPhase | null>(null);
  const [code, setCode] = useState('');

  const needsMfa = status === 'authenticated' && mfaPending(me);
  const ready = status === 'authenticated' && !mfaPending(me) && portalAccess(me, portal).allowed;

  useEffect(() => {
    if (ready) router.replace(destination);
  }, [ready, destination, router]);

  const beginMfa = useCallback(async () => {
    setMfa({ kind: 'loading' });
    setError(null);
    try {
      const state = await getStepUpState();
      const verified = state.factors.find((f) => f.status === 'verified');
      if (verified) {
        const challenge = await startStepUpChallenge(verified.id);
        setMfa({ kind: 'verify', factorId: verified.id, challengeId: challenge.challenge_id });
        return;
      }
      const enrollment = await enrollTotpFactor(`Authenticator ${Date.now()}`);
      const challenge = await startStepUpChallenge(enrollment.factor_id);
      setMfa({ kind: 'enroll', enrollment, challengeId: challenge.challenge_id });
    } catch (err) {
      setMfa(null);
      setError(authErrorMessage(err));
    }
  }, []);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const session = await login({ email: email.trim(), password, redirectTo: destination });
      setPassword('');
      if (mfaPending(session.me)) {
        await beginMfa();
      } else if (!portalAccess(session.me, portal).allowed) {
        setError(`Akun ini tidak memiliki akses ke ${rule.label}.`);
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!mfa || mfa.kind === 'loading') return;
    setSubmitting(true);
    setError(null);
    try {
      const factorId = mfa.kind === 'enroll' ? mfa.enrollment.factor_id : mfa.factorId;
      const session = await verifyStepUp({ factorId, challengeId: mfa.challengeId, code });
      applySession(session);
      setCode('');
      if (!portalAccess(session.me, portal).allowed) {
        setError(`Akun ini tidak memiliki akses ke ${rule.label}.`);
      }
    } catch (err) {
      setError(authErrorMessage(err));
      // A failed attempt consumes the challenge; issue a fresh one.
      setMfa(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          <img
            src="/logo-icon.png"
            alt="Sejuta Masjid Sejuta WiFi"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto object-contain"
          />
          <div>
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">
              {needsMfa ? 'Verifikasi Dua Langkah' : title}
            </h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-1">
              {needsMfa
                ? 'Peran Anda mewajibkan kode dari aplikasi authenticator (TOTP).'
                : subtitle}
            </p>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-semibold text-[#B91C1C] bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl p-3"
          >
            {error}
          </p>
        )}

        {status === 'loading' || ready ? (
          <div className="flex justify-center py-6" role="status">
            <Loader2 className="w-6 h-6 animate-spin text-[#1769C2]" aria-hidden="true" />
            <span className="sr-only">Memuat…</span>
          </div>
        ) : needsMfa ? (
          <MfaStep
            phase={mfa}
            code={code}
            submitting={submitting}
            onCodeChange={setCode}
            onSubmit={handleVerify}
            onRetry={() => void beginMfa()}
          />
        ) : (
          <form onSubmit={handleLogin} className="space-y-4" noValidate={false}>
            <div className="relative">
              <label htmlFor="login-email" className="sr-only">
                Email
              </label>
              <Mail className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                maxLength={254}
                className={inputClass}
                required
              />
            </div>
            <div className="relative">
              <label htmlFor="login-password" className="sr-only">
                Kata sandi
              </label>
              <Lock className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="login-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata sandi"
                minLength={8}
                maxLength={128}
                className={`${inputClass} pr-11`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5B6474]"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              Masuk
            </button>
            <Link
              href={`/lupa-sandi?kembali=${encodeURIComponent(rule.loginPath)}`}
              className="block text-center text-xs font-bold text-[#1769C2] hover:underline"
            >
              Lupa kata sandi?
            </Link>
          </form>
        )}

        {!needsMfa && (
          <div className="space-y-2">
            {registerLink && (
              <Link
                href={registerLink.href}
                className="w-full min-h-[44px] rounded-xl border border-[#15803D] text-[#15803D] dark:text-emerald-400 text-xs font-bold flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
              >
                {registerLink.label}
              </Link>
            )}
            <Link
              href="/"
              className="w-full min-h-[44px] rounded-xl text-xs font-bold text-[#1769C2] flex items-center justify-center hover:underline"
            >
              Kembali ke Portal Publik
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function MfaStep({
  phase,
  code,
  submitting,
  onCodeChange,
  onSubmit,
  onRetry,
}: {
  phase: MfaPhase | null;
  code: string;
  submitting: boolean;
  onCodeChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onRetry: () => void;
}) {
  if (phase === null) {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="w-full min-h-[48px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold text-[#102F60] dark:text-white"
      >
        Mulai verifikasi authenticator
      </button>
    );
  }
  if (phase.kind === 'loading') {
    return (
      <div className="flex justify-center py-6" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-[#1769C2]" aria-hidden="true" />
        <span className="sr-only">Menyiapkan verifikasi…</span>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4 text-xs">
      {phase.kind === 'enroll' && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              Pindai kode QR ini dengan aplikasi authenticator (misalnya Google Authenticator atau
              Authy), lalu masukkan kode 6 digit yang muncul.
            </p>
          </div>
          {/* Rendered as an image so any markup inside the SVG can never execute. */}
          <img
            src={`data:image/svg+xml;utf8,${encodeURIComponent(phase.enrollment.qr_code_svg)}`}
            alt="Kode QR untuk aplikasi authenticator"
            className="w-48 h-48 mx-auto bg-white rounded-xl p-2"
          />
          <p className="text-center break-all font-mono text-[11px] text-[#5B6474] dark:text-slate-300">
            Kunci manual: {phase.enrollment.secret}
          </p>
        </div>
      )}
      <div className="relative">
        <label htmlFor="mfa-code" className="block font-bold mb-1">
          Kode authenticator
        </label>
        <KeyRound className="w-4 h-4 text-[#5B6474] absolute left-3.5 bottom-3.5" aria-hidden="true" />
        <input
          id="mfa-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => onCodeChange(e.target.value.replace(/\D/g, ''))}
          className={`${inputClass} font-mono tracking-widest text-center`}
          required
        />
      </div>
      <button
        type="submit"
        disabled={submitting || code.length !== 6}
        className="w-full min-h-[48px] rounded-xl bg-[#15803D] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
      >
        {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        Verifikasi
      </button>
    </form>
  );
}
