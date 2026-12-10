'use client';

import {
  ApiError,
  createSession,
  deleteSession,
  getMe,
  hasSessionCookie,
  refreshSession,
  type MeView,
  type SessionEstablished,
} from '@sejuta/api-client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'unavailable';

interface AuthContextValue {
  status: AuthStatus;
  me: MeView | null;
  /** Re-read the actor from the API (after login, MFA or role changes). */
  reload: () => Promise<void>;
  login: (input: { email: string; password: string; redirectTo?: string | null }) => Promise<SessionEstablished>;
  /** Store the actor returned by a session-establishing call (login, refresh, MFA verify). */
  applySession: (session: SessionEstablished) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function loadActor(signal?: AbortSignal): Promise<MeView | null> {
  // Anonymous visitors skip the two round trips that could only answer 401.
  if (!hasSessionCookie()) return null;
  try {
    return await getMe(signal);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }
  // The access cookie expired: try the refresh cookie once.
  try {
    return (await refreshSession()).me;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [me, setMe] = useState<MeView | null>(null);

  const reload = useCallback(async () => {
    try {
      const actor = await loadActor();
      setMe(actor);
      setStatus(actor ? 'authenticated' : 'anonymous');
    } catch {
      setMe(null);
      setStatus('unavailable');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadActor(controller.signal)
      .then((actor) => {
        setMe(actor);
        setStatus(actor ? 'authenticated' : 'anonymous');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setMe(null);
        setStatus('unavailable');
      });
    return () => controller.abort();
  }, []);

  const applySession = useCallback((session: SessionEstablished) => {
    setMe(session.me);
    setStatus('authenticated');
  }, []);

  const login = useCallback(
    async (input: { email: string; password: string; redirectTo?: string | null }) => {
      const session = await createSession(input);
      applySession(session);
      return session;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await deleteSession();
    } finally {
      setMe(null);
      setStatus('anonymous');
    }
  }, []);

  const value = useMemo(
    () => ({ status, me, reload, login, applySession, logout }),
    [status, me, reload, login, applySession, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
