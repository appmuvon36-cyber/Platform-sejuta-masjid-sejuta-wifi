'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { derivePortalSessions } from '@/lib/auth/sessions';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  SEED_CAMPAIGNS,
  SEED_ISP_JOBS,
  SEED_ISP_PARTNERS,
  SEED_ISP_SETTLEMENTS,
  SEED_MOSQUES,
} from '@/lib/data/seed';
import {
  SEED_GEO_ISP_COMPARISONS,
  SEED_GEO_REGIONS,
  SEED_NATIONAL_PROGRAMS,
  SEED_PLATFORM_CONFIG,
} from '@/lib/data/portalsSeed';
import type {
  Campaign,
  CampaignStatus,
  GeoIspComparisonRow,
  GeoRegionMetric,
  IspDocument,
  IspJob,
  IspPartner,
  IspSettlement,
  IspTeamMember,
  Mosque,
  PlatformNationalProgram,
  PlatformSystemConfig,
} from '@sejuta/schemas';

export type ThemeMode = 'light' | 'dark';

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  mapsApiKey: string;
  mapsQuotaExceeded: boolean;
  setMapsQuotaExceeded: (val: boolean) => void;

  mosques: Mosque[];
  campaigns: Campaign[];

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
  // 2. Geographic & Network Intelligence state & actions
  geoSession: { loggedIn: boolean; analystName: string; email: string; roleLabel: string };
  geoRegions: GeoRegionMetric[];
  geoIspComparisons: GeoIspComparisonRow[];

  // 3. Finance Management state & actions
  financeSession: { loggedIn: boolean; officerName: string; email: string; roleLabel: string };

  // 4. Notification & Support state & actions
  supportSession: { loggedIn: boolean; userName: string; unitLabel: string };
  // 5. Super Admin Control Plane state & actions
  adminSession: { loggedIn: boolean; adminName: string; email: string; mfaVerified: boolean };
  nationalPrograms: PlatformNationalProgram[];
  platformConfig: PlatformSystemConfig;
  createNationalProgram: (input: Omit<PlatformNationalProgram, 'id'>) => void;
  updatePlatformConfig: (updates: Partial<PlatformSystemConfig>, reason: string) => void;

  // Campaign Management state & actions
  campaignSession: {
    loggedIn: boolean;
    adminName: string;
    roleLabel: string;
    regionScope: string;
  };

  // ISP Partner Management state & actions
  ispPartners: IspPartner[];
  ispSession: {
    loggedIn: boolean;
    ispId: string;
    operatorName: string;
    operatorRole: string;
  };
  ispJobs: IspJob[];
  ispSettlements: IspSettlement[];
  updateIspPartnerProfile: (ispId: string, updates: Partial<IspPartner>) => void;
  updateIspDocument: (ispId: string, docId: string, updates: Partial<IspDocument>) => void;
  addIspTeamMember: (ispId: string, member: Omit<IspTeamMember, 'id'>) => void;
  toggleIspTeamActive: (ispId: string, memberId: string) => void;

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

  const [mosques] = useState<Mosque[]>(SEED_MOSQUES);
  const [campaigns] = useState<Campaign[]>(SEED_CAMPAIGNS);
  const [favoriteMosqueIds, setFavoriteMosqueIds] = useState<string[]>([
    'mosque-al-ikhlas',
    'mosque-agung-bogor',
  ]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);



  const [ispPartners, setIspPartners] = useState<IspPartner[]>(SEED_ISP_PARTNERS);
  const [ispJobs, setIspJobs] = useState<IspJob[]>(SEED_ISP_JOBS);
  const [ispSettlements] = useState<IspSettlement[]>(SEED_ISP_SETTLEMENTS);

  // 2. Geo & Network state
  const [geoRegions] = useState<GeoRegionMetric[]>(SEED_GEO_REGIONS);
  const [geoIspComparisons] = useState<GeoIspComparisonRow[]>(SEED_GEO_ISP_COMPARISONS);

  // 3. Finance state

  // 5. Super Admin Control Plane state
  const [nationalPrograms, setNationalPrograms] = useState<PlatformNationalProgram[]>(
    SEED_NATIONAL_PROGRAMS
  );
  const [platformConfig, setPlatformConfig] = useState<PlatformSystemConfig>(SEED_PLATFORM_CONFIG);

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
        showToast(exists ? 'Masjid dihapus dari favorit.' : 'Masjid disimpan ke daftar favorit.');
        return next;
      });
    },
    [showToast]
  );




  // --- ISP Partner Management Handlers ---


  const updateIspPartnerProfile = useCallback(
    (ispId: string, updates: Partial<IspPartner>) => {
      setIspPartners((prev) => prev.map((p) => (p.id === ispId ? { ...p, ...updates } : p)));
      showToast('Profil perusahaan ISP berhasil diperbarui.');
    },
    [showToast]
  );

  const updateIspDocument = useCallback(
    (ispId: string, docId: string, updates: Partial<IspDocument>) => {
      setIspPartners((prev) =>
        prev.map((p) =>
          p.id === ispId
            ? {
                ...p,
                documents: p.documents.map((d) => (d.id === docId ? { ...d, ...updates } : d)),
              }
            : p
        )
      );
      showToast('Dokumen legalitas ISP berhasil diperbarui.');
    },
    [showToast]
  );

  const addIspTeamMember = useCallback(
    (ispId: string, member: Omit<IspTeamMember, 'id'>) => {
      setIspPartners((prev) =>
        prev.map((p) =>
          p.id === ispId
            ? { ...p, teamMembers: [{ ...member, id: `it-${Date.now()}` }, ...p.teamMembers] }
            : p
        )
      );
      showToast('Anggota tim operator ISP ditambahkan.');
    },
    [showToast]
  );

  const toggleIspTeamActive = useCallback((ispId: string, memberId: string) => {
    setIspPartners((prev) =>
      prev.map((p) =>
        p.id === ispId
          ? {
              ...p,
              teamMembers: p.teamMembers.map((m) =>
                m.id === memberId ? { ...m, active: !m.active } : m
              ),
            }
          : p
      )
    );
  }, []);

  // --- 2. Geo & Network Handlers ---


  // --- 3. Finance Management Handlers ---


  // --- 5. Super Admin Control Plane Handlers ---

  const createNationalProgram = useCallback(
    (input: Omit<PlatformNationalProgram, 'id'>) => {
      setNationalPrograms((prev) => [{ ...input, id: `nat-${Date.now()}` }, ...prev]);
      showToast(`Program nasional ${input.title} berhasil dibuat.`);
    },
    [showToast]
  );

  const updatePlatformConfig = useCallback(
    (updates: Partial<PlatformSystemConfig>, reason: string) => {
      setPlatformConfig((prev) => ({ ...prev, ...updates }));
      showToast('Konfigurasi platform disimpan dan tercatat di log audit.');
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
        mosques,
        campaigns,
        favoriteMosqueIds,
        toggleFavoriteMosque,
        mosqueSession,
        campaignSession,
        ispPartners,
        ispSession,
        ispJobs,
        ispSettlements,
        updateIspPartnerProfile,
        updateIspDocument,
        addIspTeamMember,
        toggleIspTeamActive,
        sponsorSession,
        geoSession,
        geoRegions,
        geoIspComparisons,
        financeSession,
        supportSession,
        adminSession,
        nationalPrograms,
        platformConfig,
        createNationalProgram,
        updatePlatformConfig,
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
