'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface Resource<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
}

interface Loaded<T> {
  key: string;
  depsKey: string;
  data: T | null;
  error: unknown;
}

/**
 * Load data from the API for the current inputs. The loader re-runs when any
 * value in `deps` changes (deps must be JSON-serialisable: ids, codes, flags);
 * in-flight requests are aborted on change or unmount, so stale responses
 * never overwrite newer ones. Data for other inputs is never returned; data
 * stays visible during `reload()`. Pass `enabled: false` to wait for a
 * prerequisite (for example a selected province).
 */
export function useResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  enabled = true,
): Resource<T> {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<Loaded<T> | null>(null);
  const loaderRef = useRef(loader);
  const depsKey = JSON.stringify(deps);
  const key = `${depsKey}#${nonce}`;

  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    loaderRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, depsKey, data, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ key, depsKey, data: null, error });
      });
    return () => controller.abort();
  }, [enabled, key, depsKey]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const current = enabled && state !== null && state.depsKey === depsKey;
  return {
    data: current ? state.data : null,
    error: current && state.key === key ? state.error : null,
    loading: enabled && state?.key !== key,
    reload,
  };
}
