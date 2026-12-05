'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { apiErrorMessage } from '@/lib/api/messages';
import { ApiError, getStepUpState, startStepUpChallenge, verifyStepUp } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { KeyRound, Loader2 } from 'lucide-react';
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

type Guard = <T>(action: () => Promise<T>) => Promise<T>;

interface Pending {
  resolve: () => void;
  reject: (error: unknown) => void;
  original: unknown;
}

interface Challenge {
  factorId: string;
  challengeId: string;
}

const StepUpContext = createContext<Guard | null>(null);

function needsStepUp(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'STEP_UP_REQUIRED' || error.code === 'MFA_REQUIRED');
}

/**
 * Runs privileged actions and, when the API answers STEP_UP_REQUIRED, asks for
 * a fresh authenticator code (API_CONTRACTS §4.4) and then retries the action
 * once. Cancelling the dialog rejects with the original error.
 */
export function StepUpProvider({ children }: { children: React.ReactNode }) {
  const { applySession } = useAuth();
  const pending = useRef<Pending | null>(null);
  const [open, setOpen] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const begin = useCallback(async () => {
    setError(null);
    setChallenge(null);
    setBusy(true);
    try {
      const state = await getStepUpState();
      const factor = state.factors.find((f) => f.status === 'verified');
      if (!factor) {
        setError('Akun Anda belum memiliki aplikasi autentikator. Keluar lalu masuk kembali untuk mendaftarkannya.');
        return;
      }
      const started = await startStepUpChallenge(factor.id);
      setChallenge({ factorId: factor.id, challengeId: started.challenge_id });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const close = useCallback(() => {
    const current = pending.current;
    pending.current = null;
    setOpen(false);
    setCode('');
    current?.reject(current.original);
  }, []);

  const guard = useCallback<Guard>(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      try {
        return await action();
      } catch (err) {
        if (!needsStepUp(err)) throw err;
        pending.current?.reject(pending.current.original);
        await new Promise<void>((resolve, reject) => {
          pending.current = { resolve, reject, original: err };
          setCode('');
          setOpen(true);
          void begin();
        });
        return action();
      }
    },
    [begin],
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!challenge || code.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const session = await verifyStepUp({ ...challenge, code });
      applySession(session);
      const current = pending.current;
      pending.current = null;
      setOpen(false);
      setCode('');
      current?.resolve();
    } catch (err) {
      setError(apiErrorMessage(err, 'Kode tidak valid. Coba lagi.'));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const value = useMemo(() => guard, [guard]);

  return (
    <StepUpContext.Provider value={value}>
      {children}
      <ModalCard
        open={open}
        onClose={close}
        title="Verifikasi ulang diperlukan"
        subtitle="Masukkan kode 6 digit dari aplikasi autentikator untuk melanjutkan tindakan ini."
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={submit} className="space-y-3 text-xs">
          <div className="relative">
            <label htmlFor="step-up-code" className="block font-bold mb-1">
              Kode authenticator
            </label>
            <KeyRound className="w-4 h-4 text-[#5B6474] absolute left-3.5 bottom-3.5" aria-hidden="true" />
            <input
              id="step-up-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              disabled={!challenge}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="w-full min-h-[48px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-mono tracking-widest text-center"
              required
            />
          </div>
          {error && (
            <p role="alert" className="text-red-600 dark:text-red-300">
              {error}{' '}
              {!challenge && (
                <button type="button" onClick={() => void begin()} className="font-bold underline">
                  Coba lagi
                </button>
              )}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !challenge || code.length !== 6}
            className="w-full min-h-[48px] rounded-xl bg-[#15803D] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Verifikasi & lanjutkan
          </button>
        </form>
      </ModalCard>
    </StepUpContext.Provider>
  );
}

/** Wrap a privileged API call so a required step-up is handled in place. */
export function useGuardedAction(): Guard {
  const value = useContext(StepUpContext);
  if (!value) throw new Error('useGuardedAction must be used inside <StepUpProvider>');
  return value;
}
