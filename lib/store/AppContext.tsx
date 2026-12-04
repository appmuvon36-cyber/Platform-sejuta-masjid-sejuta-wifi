'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  SEED_CAMPAIGNS,
  SEED_DOCUMENTS,
  SEED_FAQS,
  SEED_GALLERY,
  SEED_INTERESTS,
  SEED_MOSQUES,
  SEED_NEWS,
  SEED_NOTIFICATIONS,
  SEED_STAFF,
} from '@/lib/data/seed';
import type {
  Campaign,
  FaqItem,
  GalleryItem,
  HouseholdInterest,
  InterestStatus,
  Mosque,
  MosqueDocument,
  MosqueStaffMember,
  NewsArticle,
  NotificationItem,
  SupportTicket,
} from '@/packages/schemas';

export type ThemeMode = 'light' | 'dark';

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  selectedRegion: string;
  setSelectedRegion: (region: string) => void;
  mapsApiKey: string;
  mapsQuotaExceeded: boolean;
  setMapsQuotaExceeded: (val: boolean) => void;

  mosques: Mosque[];
  campaigns: Campaign[];
  interests: HouseholdInterest[];
  staff: MosqueStaffMember[];
  documents: MosqueDocument[];
  gallery: GalleryItem[];
  news: NewsArticle[];
  notifications: NotificationItem[];
  faqs: FaqItem[];
  tickets: SupportTicket[];

  favoriteMosqueIds: string[];
  toggleFavoriteMosque: (mosqueId: string) => void;

  householdUser: {
    name: string;
    email: string;
    phone: string;
    loggedIn: boolean;
  };
  mosqueSession: {
    loggedIn: boolean;
    mosqueId: string;
    managerName: string;
    managerRole: string;
  };
  loginMosque: (identifier: string) => void;
  logoutMosque: () => void;
  registerMosque: (input: {
    name: string;
    province: string;
    city: string;
    district: string;
    village: string;
    address: string;
    capacity: number;
    managerName: string;
    phone: string;
    lat?: number;
    lng?: number;
  }) => Mosque;

  submitInterest: (
    payload: Omit<
      HouseholdInterest,
      'id' | 'trackingCode' | 'status' | 'createdAt' | 'updatedAt' | 'consentVersion'
    >
  ) => { interest: HouseholdInterest; duplicate: boolean };
  updateInterestData: (
    id: string,
    updates: Partial<
      Pick<HouseholdInterest, 'address' | 'packagePreference' | 'notes' | 'marketingConsent' | 'lat' | 'lng'>
    >
  ) => void;
  respondToIspOffer: (id: string, decision: 'ACCEPTED' | 'DECLINED') => void;
  withdrawInterest: (id: string) => void;
  updateInterestStatusByMosque: (id: string, status: InterestStatus) => void;
  updateHouseholdProfile: (updates: { name: string; email: string; phone: string }) => void;

  updateMosqueProfile: (mosqueId: string, updates: Partial<Mosque>) => void;
  requestFreeWifiCampaign: (
    mosqueId: string,
    readinessNote: string,
    coords?: { lat: number; lng: number }
  ) => void;
  addStaffMember: (member: Omit<MosqueStaffMember, 'id'>) => void;
  updateStaffMember: (id: string, updates: Partial<Omit<MosqueStaffMember, 'id' | 'mosqueId'>>) => void;
  deleteStaffMember: (id: string) => void;
  toggleStaffActive: (id: string) => void;
  addMosqueDocument: (doc: Omit<MosqueDocument, 'id' | 'uploadedAt' | 'verified'>) => void;
  addGalleryItem: (item: Omit<GalleryItem, 'id'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (scope: 'PUBLIC' | 'MOSQUE') => void;
  submitSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'createdAt' | 'status'>) => SupportTicket;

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
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('smw-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });
  const [selectedRegion, setSelectedRegion] = useState<string>('Seluruh Indonesia');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  const [mosques, setMosques] = useState<Mosque[]>(SEED_MOSQUES);
  const [campaigns, setCampaigns] = useState<Campaign[]>(SEED_CAMPAIGNS);
  const [interests, setInterests] = useState<HouseholdInterest[]>(SEED_INTERESTS);
  const [staff, setStaff] = useState<MosqueStaffMember[]>(SEED_STAFF);
  const [documents, setDocuments] = useState<MosqueDocument[]>(SEED_DOCUMENTS);
  const [gallery, setGallery] = useState<GalleryItem[]>(SEED_GALLERY);
  const [news] = useState<NewsArticle[]>(SEED_NEWS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(SEED_NOTIFICATIONS);
  const [faqs] = useState<FaqItem[]>(SEED_FAQS);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [favoriteMosqueIds, setFavoriteMosqueIds] = useState<string[]>([
    'mosque-al-ikhlas',
    'mosque-agung-bogor',
  ]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [householdUser, setHouseholdUser] = useState({
    name: 'Akun Pemohon Warga',
    email: 'warga@sejutamasjidwifi.id',
    phone: '081234567890',
    loggedIn: true,
  });

  const [mosqueSession, setMosqueSession] = useState({
    loggedIn: true,
    mosqueId: 'mosque-al-ikhlas',
    managerName: 'H. Ahmad Fauzi',
    managerRole: 'Ketua DKM',
  });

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

  const loginMosque = useCallback(
    (identifier: string) => {
      setMosqueSession({
        loggedIn: true,
        mosqueId: 'mosque-al-ikhlas',
        managerName: identifier.includes('@') ? identifier.split('@')[0] : 'H. Ahmad Fauzi',
        managerRole: 'Ketua DKM',
      });
      showToast('Berhasil masuk ke Portal Pengelolaan Masjid.');
    },
    [showToast]
  );

  const logoutMosque = useCallback(() => {
    setMosqueSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Anda telah keluar dari Portal Pengelolaan Masjid.');
  }, [showToast]);

  const registerMosque = useCallback(
    (input: {
      name: string;
      province: string;
      city: string;
      district: string;
      village: string;
      address: string;
      capacity: number;
      managerName: string;
      phone: string;
      lat?: number;
      lng?: number;
    }) => {
      const id = `mosque-${Date.now()}`;
      const slug = `${input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-4)}`;
      const newMosque: Mosque = {
        id,
        slug,
        name: input.name,
        type: "Masjid Jami'",
        address: input.address,
        village: input.village || 'Pusat',
        district: input.district,
        city: input.city,
        province: input.province,
        phone: input.phone,
        email: `dkm@${slug}.or.id`,
        establishedYear: 2026,
        capacity: input.capacity || 500,
        managerName: `DKM ${input.name}`,
        chairmanName: input.managerName,
        description: `${input.name} mengajukan partisipasi program Sejuta Masjid, Sejuta WiFi di wilayah ${input.district}, ${input.city}.`,
        imageUrl: '/images/mosque_al_ikhlas.jpg',
        verificationStatus: 'UNDER_REVIEW',
        lat: input.lat ?? -6.5971,
        lng: input.lng ?? 106.806,
        distanceKm: 1.5,
        facilities: [
          {
            id: 'f1',
            label: 'Ruang Ibadah Utama',
            detail: `Kapasitas ± ${input.capacity || 500} jamaah`,
            available: true,
            iconName: 'building',
          },
          {
            id: 'f2',
            label: 'WiFi Masjid (Diajukan)',
            detail: 'Menunggu verifikasi DKM & kampanye 25 minat',
            available: false,
            iconName: 'wifi',
          },
        ],
      };

      const newCampaign: Campaign = {
        id: `camp-${Date.now()}`,
        mosqueId: id,
        title: `Kampanye WiFi ${input.name}`,
        targetValidInterests: 25,
        validInterestsCount: 0,
        rawSubmissionsCount: 0,
        status: 'UNDER_REVIEW',
        periodStart: '2026-12-03',
        periodEnd: '2027-03-03',
        assignedIspName: null,
        sponsorName: null,
        sponsorDisclosure: null,
        freeWifiMonths: 12,
        wifiServiceStatus: 'PENDING_FUNDING',
        activatedAt: null,
        expiresAt: null,
      };

      setMosques((prev) => [newMosque, ...prev]);
      setCampaigns((prev) => [newCampaign, ...prev]);
      setMosqueSession({
        loggedIn: true,
        mosqueId: id,
        managerName: input.managerName,
        managerRole: 'Ketua DKM',
      });
      showToast('Pendaftaran masjid terkirim dan berstatus Dalam Tinjauan.');
      return newMosque;
    },
    [showToast]
  );

  const submitInterest = useCallback(
    (
      payload: Omit<
        HouseholdInterest,
        'id' | 'trackingCode' | 'status' | 'createdAt' | 'updatedAt' | 'consentVersion'
      >
    ) => {
      const normalizedPhone = payload.phone.replace(/\D/g, '');
      const duplicateRecord = interests.find(
        (item) =>
          item.campaignId === payload.campaignId &&
          item.phone.replace(/\D/g, '') === normalizedPhone &&
          item.status !== 'DITARIK_PEMOHON'
      );

      if (duplicateRecord) {
        return { interest: duplicateRecord, duplicate: true };
      }

      const now = new Date().toISOString();
      const trackingCode = `SMW-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const hasValidContactAndPin = Boolean(payload.phone.trim());
      const newRecord: HouseholdInterest = {
        ...payload,
        phoneVerified: hasValidContactAndPin,
        id: `int-${Date.now()}`,
        trackingCode,
        status: hasValidContactAndPin ? 'TERVERIFIKASI' : 'MINAT_DITERIMA',
        consentVersion: 'sejuta-masjid-wifi-2026',
        createdAt: now,
        updatedAt: now,
      };

      setInterests((prev) => [newRecord, ...prev]);

      // Unique WhatsApp number & pinned location increments valid campaign counter
      setCampaigns((prev) =>
        prev.map((camp) => {
          if (camp.id !== payload.campaignId) return camp;
          const nextValid = hasValidContactAndPin
            ? Math.min(camp.targetValidInterests, camp.validInterestsCount + 1)
            : camp.validInterestsCount;
          const reached = nextValid >= camp.targetValidInterests;
          return {
            ...camp,
            rawSubmissionsCount: camp.rawSubmissionsCount + 1,
            validInterestsCount: nextValid,
            status: reached && camp.status === 'COLLECTING' ? 'TARGET_REACHED' : camp.status,
          };
        })
      );

      setNotifications((prev) => [
        {
          id: `not-${Date.now()}`,
          scope: 'PUBLIC',
          category: 'Kampanye',
          title: 'Formulir Minat Diterima',
          message: `Pendaftaran Anda dengan kode ${trackingCode} telah tercatat.`,
          timeLabel: 'Baru saja',
          group: 'Hari ini',
          read: false,
          href: '/tracking',
        },
        ...prev,
      ]);

      return { interest: newRecord, duplicate: false };
    },
    [interests]
  );

  const updateInterestData = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<HouseholdInterest, 'address' | 'packagePreference' | 'notes' | 'marketingConsent' | 'lat' | 'lng'>
      >
    ) => {
      setInterests((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item
        )
      );
      showToast('Data permohonan minat berhasil diperbarui.');
    },
    [showToast]
  );

  const withdrawInterest = useCallback(
    (id: string) => {
      let targetCampaignId: string | null = null;
      let wasVerified = false;
      setInterests((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          targetCampaignId = item.campaignId;
          wasVerified = item.phoneVerified && item.status !== 'DITARIK_PEMOHON';
          return {
            ...item,
            status: 'DITARIK_PEMOHON',
            ispDisclosureConsent: false,
            marketingConsent: false,
            updatedAt: new Date().toISOString(),
          };
        })
      );

      if (targetCampaignId && wasVerified) {
        setCampaigns((prev) =>
          prev.map((camp) =>
            camp.id === targetCampaignId
              ? { ...camp, validInterestsCount: Math.max(0, camp.validInterestsCount - 1) }
              : camp
          )
        );
      }

      showToast('Minat & persetujuan data berhasil ditarik dari program.');
    },
    [showToast]
  );

  const updateInterestStatusByMosque = useCallback(
    (id: string, status: InterestStatus) => {
      setInterests((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item
        )
      );
      showToast('Catatan verifikasi lokal diperbarui.');
    },
    [showToast]
  );

  const respondToIspOffer = useCallback(
    (id: string, decision: 'ACCEPTED' | 'DECLINED') => {
      setInterests((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                ispOfferStatus: decision,
                status: decision === 'ACCEPTED' ? 'PENJADWALAN_INSTALASI' : item.status,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      showToast(
        decision === 'ACCEPTED'
          ? 'Penawaran paket ISP disetujui. Jadwal instalasi akan dikonfirmasi oleh ISP.'
          : 'Penawaran paket ISP ditolak tanpa biaya atau penalti apa pun.'
      );
    },
    [showToast]
  );

  const updateHouseholdProfile = useCallback(
    (updates: { name: string; email: string; phone: string }) => {
      setHouseholdUser((prev) => ({ ...prev, ...updates }));
      showToast('Profil akun Anda berhasil diperbarui.');
    },
    [showToast]
  );

  const updateMosqueProfile = useCallback(
    (mosqueId: string, updates: Partial<Mosque>) => {
      setMosques((prev) => prev.map((m) => (m.id === mosqueId ? { ...m, ...updates } : m)));
      showToast('Profil masjid berhasil disimpan.');
    },
    [showToast]
  );

  const requestFreeWifiCampaign = useCallback(
    (mosqueId: string, readinessNote: string, coords?: { lat: number; lng: number }) => {
      if (coords) {
        setMosques((prev) =>
          prev.map((m) => (m.id === mosqueId ? { ...m, lat: coords.lat, lng: coords.lng } : m))
        );
      }
      setCampaigns((prev) =>
        prev.map((c) => {
          if (c.mosqueId !== mosqueId) return c;
          return {
            ...c,
            status: c.validInterestsCount >= c.targetValidInterests ? 'ISP_VALIDATION' : 'COLLECTING',
            sponsorDisclosure: readinessNote
              ? `${c.sponsorDisclosure || 'Program Kolaborasi Komunitas'} • Catatan DKM: ${readinessNote}`
              : c.sponsorDisclosure,
          };
        })
      );
      setNotifications((prev) => [
        {
          id: `not-req-${Date.now()}`,
          scope: 'MOSQUE',
          category: 'Kampanye',
          title: 'Permintaan Free WiFi Dicatat',
          message:
            'Pengajuan kesiapan & titik koordinat Google Maps masjid telah diteruskan untuk peninjauan platform.',
          timeLabel: 'Baru saja',
          group: 'Hari ini',
          read: false,
          href: '/mosque/campaigns',
        },
        ...prev,
      ]);
      showToast('Permintaan Free WiFi dan titik lokasi masjid berhasil diajukan.');
    },
    [showToast]
  );

  const addStaffMember = useCallback(
    (member: Omit<MosqueStaffMember, 'id'>) => {
      setStaff((prev) => [{ ...member, id: `st-${Date.now()}` }, ...prev]);
      showToast('Pengurus masjid baru ditambahkan.');
    },
    [showToast]
  );

  const updateStaffMember = useCallback(
    (id: string, updates: Partial<Omit<MosqueStaffMember, 'id' | 'mosqueId'>>) => {
      setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
      showToast('Data pengurus masjid berhasil diperbarui.');
    },
    [showToast]
  );

  const deleteStaffMember = useCallback(
    (id: string) => {
      setStaff((prev) => prev.filter((s) => s.id !== id));
      showToast('Pengurus masjid dihapus dari daftar.');
    },
    [showToast]
  );

  const toggleStaffActive = useCallback((id: string) => {
    setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  }, []);

  const addMosqueDocument = useCallback(
    (doc: Omit<MosqueDocument, 'id' | 'uploadedAt' | 'verified'>) => {
      const today = new Date().toISOString().slice(0, 10);
      setDocuments((prev) => [
        { ...doc, id: `doc-${Date.now()}`, uploadedAt: today, verified: false },
        ...prev,
      ]);
      showToast('Dokumen berhasil diunggah ke repositori privat.');
    },
    [showToast]
  );

  const addGalleryItem = useCallback(
    (item: Omit<GalleryItem, 'id'>) => {
      setGallery((prev) => [{ ...item, id: `gal-${Date.now()}` }, ...prev]);
      showToast('Media kegiatan berhasil ditambahkan ke galeri.');
    },
    [showToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback((scope: 'PUBLIC' | 'MOSQUE') => {
    setNotifications((prev) => prev.map((n) => (n.scope === scope ? { ...n, read: true } : n)));
  }, []);

  const submitSupportTicket = useCallback(
    (ticket: Omit<SupportTicket, 'id' | 'createdAt' | 'status'>) => {
      const created: SupportTicket = {
        ...ticket,
        id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString(),
        status: 'Diterima',
      };
      setTickets((prev) => [created, ...prev]);
      showToast(`Pesan bantuan ${created.id} telah diterima tim platform.`);
      return created;
    },
    [showToast]
  );

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        selectedRegion,
        setSelectedRegion,
        mapsApiKey,
        mapsQuotaExceeded,
        setMapsQuotaExceeded,
        mosques,
        campaigns,
        interests,
        staff,
        documents,
        gallery,
        news,
        notifications,
        faqs,
        tickets,
        favoriteMosqueIds,
        toggleFavoriteMosque,
        householdUser,
        mosqueSession,
        loginMosque,
        logoutMosque,
        registerMosque,
        submitInterest,
        updateInterestData,
        respondToIspOffer,
        withdrawInterest,
        updateInterestStatusByMosque,
        updateHouseholdProfile,
        updateMosqueProfile,
        requestFreeWifiCampaign,
        addStaffMember,
        updateStaffMember,
        deleteStaffMember,
        toggleStaffActive,
        addMosqueDocument,
        addGalleryItem,
        markNotificationRead,
        markAllNotificationsRead,
        submitSupportTicket,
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
