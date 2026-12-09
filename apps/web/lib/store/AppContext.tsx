'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { derivePortalSessions } from '@/lib/auth/sessions';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const FAVORITES_KEY = 'smw-favorite-mosques';

/** Favourite mosques are a per-device preference kept in this browser only. */
function savedFavorites(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export type ThemeMode = 'light' | 'dark';

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  mapsApiKey: string;
  mapsQuotaExceeded: boolean;
  setMapsQuotaExceeded: (val: boolean) => void;

  favoriteMosqueIds: string[];
  toggleFavoriteMosque: (mosqueId: string) => void;

  mosqueSession: {
    loggedIn: boolean;
    mosqueId: string;
    managerName: string;
    managerRole: string;
  };

  // 1. Sponsorship & CSR state & actions
  sponsorSession: { loggedIn: boolean; userName: string; roleLabel: string };
  // 2. Geographic & Network Intelligence session
  geoSession: { loggedIn: boolean; analystName: string; email: string; roleLabel: string };

  // 3. Finance Management state & actions
  financeSession: { loggedIn: boolean; officerName: string; email: string; roleLabel: string };

  // 4. Notification & Support state & actions
  supportSession: { loggedIn: boolean; userName: string; unitLabel: string };
  // 5. Super Admin Control Plane state & actions
  adminSession: { loggedIn: boolean; adminName: string; email: string; mfaVerified: boolean };

  // Campaign Management state & actions
  campaignSession: {
    loggedIn: boolean;
    adminName: string;
    roleLabel: string;
    regionScope: string;
  };

  // ISP Partner Management state & actions
  ispSession: {
    loggedIn: boolean;
    ispId: string;
    operatorName: string;
    operatorRole: string;
  };

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  mapsApiKey,
}: {
  children: React.ReactNode;
  mapsApiKey: string;
}) {
  const { me } = useAuth();
  const {
    mosqueSession,
    campaignSession,
    ispSession,
    sponsorSession,
    geoSession,
    financeSession,
    supportSession,
    adminSession,
  } = useMemo(() => derivePortalSessions(me), [me]);
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('smw-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  const [favoriteMosqueIds, setFavoriteMosqueIds] = useState<string[]>(savedFavorites);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);


  // Case A Quota Exceeded & Maps Auth Error Guard
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & { gm_authFailure?: () => void };
    const previousAuthFailure = win.gm_authFailure;
    win.gm_authFailure = () => {
      setMapsQuotaExceeded(true);
      if (typeof previousAuthFailure === 'function') previousAuthFailure();
    };
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      const joined = args.map((a) => String(a ?? '')).join(' ');
      if (
        joined.includes('OverQuotaMapError') ||
        joined.includes('QuotaExceededError') ||
        joined.includes('OVER_QUERY_LIMIT') ||
        joined.includes('BillingNotEnabledMapError')
      ) {
        setMapsQuotaExceeded(true);
      }
      originalConsoleError.apply(console, args);
    };
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = String(event.reason || '');
      if (
        reason.includes('OverQuotaMapError') ||
        reason.includes('QuotaExceededError') ||
        reason.includes('OVER_QUERY_LIMIT')
      ) {
        setMapsQuotaExceeded(true);
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => {
      console.error = originalConsoleError;
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('smw-theme', mode);
      document.documentElement.classList.toggle('dark', mode === 'dark');
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('smw-theme', next);
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      return next;
    });
  }, []);

  const toggleFavoriteMosque = useCallback(
    (mosqueId: string) => {
      setFavoriteMosqueIds((prev) => {
        const exists = prev.includes(mosqueId);
        const next = exists ? prev.filter((id) => id !== mosqueId) : [...prev, mosqueId];
        window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
        showToast(exists ? 'Masjid dihapus dari favorit.' : 'Masjid disimpan ke daftar favorit.');
        return next;
      });
    },
    [showToast]
  );

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        mapsApiKey,
        mapsQuotaExceeded,
        setMapsQuotaExceeded,
        favoriteMosqueIds,
        toggleFavoriteMosque,
        mosqueSession,
        campaignSession,
        ispSession,
        sponsorSession,
        geoSession,
        financeSession,
        supportSession,
        adminSession,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[100] bg-[#102F60] text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg border border-white/15 max-w-[92vw] text-center"
        >
          {toastMessage}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
