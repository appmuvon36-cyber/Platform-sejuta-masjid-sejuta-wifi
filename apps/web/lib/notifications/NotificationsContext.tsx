'use client';

import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { getNotificationSummary } from '@sejuta/api-client';
import React, { createContext, useContext, useEffect, useMemo } from 'react';

interface NotificationsValue {
  /** Unread in-app notifications of the signed-in actor; 0 when signed out. */
  unread: number;
  /** Fetch the unread count again (after marking notifications read). */
  refresh: () => void;
}

const NotificationsContext = createContext<NotificationsValue | null>(null);

/** Refresh the unread count when the tab regains focus, at most this often. */
const FOCUS_REFRESH_MS = 60_000;

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { status, me } = useAuth();
  const signedIn = status === 'authenticated';
  const summary = useResource((signal) => getNotificationSummary(signal), [me?.actor.id], signedIn);
  const { reload } = summary;

  useEffect(() => {
    if (!signedIn) return;
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < FOCUS_REFRESH_MS) return;
      last = Date.now();
      reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [signedIn, reload]);

  const value = useMemo<NotificationsValue>(
    () => ({ unread: signedIn ? (summary.data?.unread ?? 0) : 0, refresh: reload }),
    [signedIn, summary.data, reload],
  );
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsValue {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return value;
}
