'use client';

import { useGuardedAction } from '@/components/auth/StepUpProvider';
import { apiErrorMessage } from '@/lib/api/messages';
import { useApp } from '@/lib/store/AppContext';
import { useCallback, useState } from 'react';

export interface Action {
  busy: boolean;
  error: string | null;
  clearError: () => void;
  /** Run a mutation (with step-up handling); on success toast and call `after`. Returns success. */
  run: (action: () => Promise<unknown>, success?: string, after?: () => void) => Promise<boolean>;
}

export function useAction(): Action {
  const guard = useGuardedAction();
  const { showToast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (action: () => Promise<unknown>, success?: string, after?: () => void) => {
      setBusy(true);
      setError(null);
      try {
        await guard(action);
        if (success) showToast(success);
        after?.();
        return true;
      } catch (err) {
        setError(apiErrorMessage(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [guard, showToast],
  );

  return { busy, error, clearError: useCallback(() => setError(null), []), run };
}
