'use client';

import type { Page } from '@sejuta/api-client';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface PagedList<T> {
  items: T[];
  error: unknown;
  loading: boolean;
  hasMore: boolean;
  loadMore: () => void;
  reload: () => void;
}

interface Pages<T> {
  depsKey: string;
  items: T[];
  cursor: string | null;
  error: unknown;
}

/**
 * Accumulate pages of a cursor-paginated endpoint. Changing `deps` (filters,
 * JSON-serialisable) starts again from the first page; responses for older
 * filters are dropped.
 */
export function usePagedList<T>(
  loader: (cursor: string | null, signal: AbortSignal) => Promise<Page<T>>,
  deps: readonly unknown[],
): PagedList<T> {
  const [nonce, setNonce] = useState(0);
  const depsKey = JSON.stringify([...deps, nonce]);
  const [state, setState] = useState<Pages<T> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const loaderRef = useRef(loader);
  const moreController = useRef<AbortController | null>(null);

  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    const controller = new AbortController();
    moreController.current?.abort();
    loaderRef
      .current(null, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setState({ depsKey, items: page.items, cursor: page.nextCursor, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ depsKey, items: [], cursor: null, error });
      });
    return () => controller.abort();
  }, [depsKey]);

  const current = state !== null && state.depsKey === depsKey ? state : null;

  const loadMore = useCallback(() => {
    if (!current?.cursor || loadingMore) return;
    const controller = new AbortController();
    moreController.current = controller;
    setLoadingMore(true);
    loaderRef
      .current(current.cursor, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setState((prev) =>
          prev && prev.depsKey === depsKey
            ? { depsKey, items: [...prev.items, ...page.items], cursor: page.nextCursor, error: null }
            : prev,
        );
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState((prev) => (prev && prev.depsKey === depsKey ? { ...prev, error } : prev));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingMore(false);
      });
  }, [current, loadingMore, depsKey]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return {
    items: current?.items ?? [],
    error: current?.error ?? null,
    loading: current === null || loadingMore,
    hasMore: Boolean(current?.cursor),
    loadMore,
    reload,
  };
}
