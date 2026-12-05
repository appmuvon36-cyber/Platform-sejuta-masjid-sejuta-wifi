'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  SEED_CAMPAIGN_AUDITS,
  SEED_CAMPAIGNS,
  SEED_DOCUMENTS,
  SEED_FAQS,
  SEED_GALLERY,
  SEED_INTERESTS,
  SEED_ISP_COVERAGE,
  SEED_ISP_JOBS,
  SEED_ISP_PARTNERS,
  SEED_ISP_SETTLEMENTS,
  SEED_MOSQUES,
  SEED_NEWS,
  SEED_NOTIFICATIONS,
  SEED_STAFF,
} from '@/lib/data/seed';
import {
  SEED_ADMIN_AUDITS,
  SEED_ADMIN_ORGS,
  SEED_ADMIN_USERS,
  SEED_AD_PLACEMENTS,
  SEED_ANNOUNCEMENTS,
  SEED_DSR_REQUESTS,
  SEED_EXTRA_NOTIFICATIONS,
  SEED_FINANCE_AUDIT,
  SEED_FINANCE_BUDGETS,
  SEED_FINANCE_CONTRACTS,
  SEED_FINANCE_INVOICES,
  SEED_FINANCE_PAYOUTS,
  SEED_FINANCE_RECONCILIATIONS,
  SEED_FINANCE_TRANSACTIONS,
  SEED_GEO_ISP_COMPARISONS,
  SEED_GEO_REGIONS,
  SEED_NATIONAL_PROGRAMS,
  SEED_PLATFORM_CONFIG,
  SEED_SPONSOR_ORG,
  SEED_SPONSOR_PROGRAMS,
  SEED_SUPPORT_PREFS,
  SEED_SUPPORT_TICKETS,
  SEED_SYSTEM_SERVICES,
} from '@/lib/data/portalsSeed';
import type {
  AdminControlAuditLog,
  Campaign,
  CampaignAuditEvent,
  CampaignStatus,
  FaqItem,
  FinanceAuditEntry,
  FinanceBudget,
  FinanceInvoice,
  FinancePartnerContract,
  FinancePayout,
  FinanceReconciliation,
  FinanceTransaction,
  GalleryItem,
  GeoIspComparisonRow,
  GeoRegionMetric,
  HouseholdInterest,
  InterestStatus,
  IspAssignedLead,
  IspCoverageZone,
  IspDocument,
  IspJob,
  IspJobEvidence,
  IspJobStage,
  IspPackage,
  IspPartner,
  IspSettlement,
  IspTeamMember,
  Mosque,
  MosqueDocument,
  MosqueStaffMember,
  NewsArticle,
  NotificationItem,
  NotificationScope,
  PlatformAdPlacement,
  PlatformAnnouncement,
  PlatformNationalProgram,
  PlatformOrganizationRecord,
  PlatformSystemConfig,
  PlatformUserAccount,
  PortalSupportMessage,
  PortalSupportTicket,
  PrivacyDsrRequest,
  SponsorOrganization,
  SponsorProgram,
  SupportFeedbackEntry,
  SupportNotificationPrefs,
  SupportTicket,
  SystemServiceStatusItem,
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
  markAllNotificationsRead: (scope: NotificationScope) => void;
  submitSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'createdAt' | 'status'>) => SupportTicket;

  // 1. Sponsorship & CSR state & actions
  sponsorSession: { loggedIn: boolean; userName: string; roleLabel: string };
  sponsorOrg: SponsorOrganization;
  sponsorPrograms: SponsorProgram[];
  loginSponsor: (identifier: string) => void;
  logoutSponsor: () => void;
  registerSponsorOrg: (input: {
    name: string;
    category: SponsorOrganization['category'];
    supportTypeLabel: string;
    email: string;
    phone: string;
    legalDocName: string;
    initialProgramType: SponsorProgram['programType'];
    supportForm: SponsorProgram['supportForm'];
    estimatedAmountIdr: number;
    targetMosques: number;
  }) => SponsorProgram;
  createSponsorProgram: (input: {
    title: string;
    programType: SponsorProgram['programType'];
    supportForm: SponsorProgram['supportForm'];
    fundingAmountIdr: number;
    targetMosques: number;
    periodStart: string;
    periodEnd: string;
  }) => SponsorProgram;
  applySponsorMosqueMatching: (programId: string, mosqueIds: string[]) => void;
  toggleSponsorProgramVisibility: (programId: string) => void;
  renewSponsorProgram: (
    programId: string,
    additionalMonths: number,
    additionalFundingIdr: number,
    note: string
  ) => void;
  updateSponsorOrgProfile: (updates: Partial<SponsorOrganization>) => void;

  // 2. Geographic & Network Intelligence state & actions
  geoSession: { loggedIn: boolean; analystName: string; email: string; roleLabel: string };
  geoRegions: GeoRegionMetric[];
  geoIspComparisons: GeoIspComparisonRow[];
  loginGeoAnalyst: (identifier: string) => void;
  logoutGeoAnalyst: () => void;

  // 3. Finance Management state & actions
  financeSession: { loggedIn: boolean; officerName: string; email: string; roleLabel: string };
  financeTransactions: FinanceTransaction[];
  financeBudgets: FinanceBudget[];
  financePayouts: FinancePayout[];
  financeInvoices: FinanceInvoice[];
  financeContracts: FinancePartnerContract[];
  financeReconciliations: FinanceReconciliation[];
  financeAudits: FinanceAuditEntry[];
  loginFinanceOfficer: (identifier: string) => void;
  logoutFinanceOfficer: () => void;
  recordFinanceTransaction: (input: Omit<FinanceTransaction, 'id' | 'timestamp' | 'referenceCode'>) => FinanceTransaction;
  reverseFinanceTransaction: (trxId: string, reason: string) => void;
  createFinanceBudget: (input: {
    programTitle: string;
    period: string;
    allocatedIdr: number;
    status: FinanceBudget['status'];
  }) => void;
  createFinancePayout: (input: {
    partnerName: string;
    partnerType: 'ISP' | 'Vendor';
    description: string;
    mosqueCount: number;
    amountIdr: number;
    activationEvidenceVerified: boolean;
  }) => void;
  approveFinancePayout: (payoutId: string, approverName: string) => void;
  uploadFinanceInvoice: (input: Omit<FinanceInvoice, 'id'>) => void;
  approveFinanceInvoice: (invoiceId: string) => void;
  addFinanceContract: (input: Omit<FinancePartnerContract, 'id'>) => void;
  runFinanceReconciliation: (sourceType: FinanceReconciliation['sourceType'], period: string) => void;

  // 4. Notification & Support state & actions
  supportSession: { loggedIn: boolean; userName: string; unitLabel: string };
  supportTickets: PortalSupportTicket[];
  supportLiveChat: PortalSupportMessage[];
  systemServices: SystemServiceStatusItem[];
  announcements: PlatformAnnouncement[];
  supportPrefs: SupportNotificationPrefs;
  supportFeedbacks: SupportFeedbackEntry[];
  loginSupportPortal: (identifier: string) => void;
  logoutSupportPortal: () => void;
  createPortalSupportTicket: (input: {
    category: PortalSupportTicket['category'];
    title: string;
    description: string;
    attachmentName?: string | null;
  }) => PortalSupportTicket;
  replyPortalSupportTicket: (ticketId: string, message: string) => void;
  sendSupportLiveChat: (message: string) => void;
  updateSupportPrefs: (updates: Partial<SupportNotificationPrefs>) => void;
  submitPlatformFeedback: (input: { category: string; message: string; rating: number }) => SupportFeedbackEntry;

  // 5. Super Admin Control Plane state & actions
  adminSession: { loggedIn: boolean; adminName: string; email: string; mfaVerified: boolean };
  adminUsers: PlatformUserAccount[];
  adminOrgs: PlatformOrganizationRecord[];
  nationalPrograms: PlatformNationalProgram[];
  adminAudits: AdminControlAuditLog[];
  platformConfig: PlatformSystemConfig;
  adPlacements: PlatformAdPlacement[];
  dsrRequests: PrivacyDsrRequest[];
  loginSuperAdmin: (identifier: string, mfaMethod?: string) => void;
  logoutSuperAdmin: () => void;
  addAdminUser: (input: Omit<PlatformUserAccount, 'id' | 'lastActive'>) => void;
  updateAdminUserRole: (userId: string, role: PlatformUserAccount['role'], reason: string) => void;
  bulkUpdateAdminUsers: (
    userIds: string[],
    status: PlatformUserAccount['status'],
    reason: string
  ) => void;
  updateAdminOrgStatus: (
    orgId: string,
    status: PlatformOrganizationRecord['status'],
    reason: string
  ) => void;
  bulkUpdateAdminOrgs: (
    orgIds: string[],
    status: PlatformOrganizationRecord['status'],
    reason: string
  ) => void;
  addAdminOrg: (input: Omit<PlatformOrganizationRecord, 'id' | 'registeredAt'>) => void;
  createNationalProgram: (input: Omit<PlatformNationalProgram, 'id'>) => void;
  approveCampaignActivationByAdmin: (campaignId: string, reason: string) => void;
  updateCampaignStatusByAdmin: (campaignId: string, status: CampaignStatus, reason: string) => void;
  updateAdPlacementStatus: (
    adId: string,
    status: PlatformAdPlacement['status'],
    reason: string
  ) => void;
  resolveDsrRequest: (
    dsrId: string,
    status: PrivacyDsrRequest['status'],
    reason: string
  ) => void;
  recordAdminAuditExport: (scopeLabel: string, format: 'CSV' | 'PDF', reason: string) => void;
  updatePlatformConfig: (updates: Partial<PlatformSystemConfig>, reason: string) => void;

  // Campaign Management state & actions
  campaignSession: {
    loggedIn: boolean;
    adminName: string;
    roleLabel: string;
    regionScope: string;
  };
  campaignAudits: CampaignAuditEvent[];
  loginCampaignAdmin: (identifier: string, roleLabel?: string) => void;
  logoutCampaignAdmin: () => void;
  createCampaign: (input: {
    mosqueId: string;
    title: string;
    description: string;
    periodStart: string;
    periodEnd: string;
    targetValidInterests: number;
    bannerUrl: string;
    materials: string[];
    sponsorName?: string | null;
    publishImmediately: boolean;
    targetChangeReason?: string;
  }) => Campaign;
  updateCampaign: (
    id: string,
    updates: Partial<Campaign>,
    auditAction?: string,
    auditDetail?: string
  ) => void;
  assignIspToCampaign: (input: {
    campaignId: string;
    ispId: string;
    purpose: string;
    dueDate: string;
    allowedFieldsScope: string;
    reason: string;
  }) => void;
  updateInterestStatusByCampaignAdmin: (id: string, status: InterestStatus, note?: string) => void;

  // ISP Partner Management state & actions
  ispPartners: IspPartner[];
  ispSession: {
    loggedIn: boolean;
    ispId: string;
    operatorName: string;
    operatorRole: string;
  };
  ispCoverage: IspCoverageZone[];
  ispJobs: IspJob[];
  ispSettlements: IspSettlement[];
  loginIspPartner: (identifier: string) => void;
  logoutIspPartner: () => void;
  registerIspPartner: (input: {
    companyName: string;
    businessType: string;
    nibNumber: string;
    email: string;
    coverageRegions: string[];
    serviceTypes: string[];
    monthlyCapacityLabel: string;
    documents: IspDocument[];
  }) => IspPartner;
  updateIspPartnerProfile: (ispId: string, updates: Partial<IspPartner>) => void;
  updateIspDocument: (ispId: string, docId: string, updates: Partial<IspDocument>) => void;
  addIspCoverageZone: (zone: Omit<IspCoverageZone, 'id'>) => void;
  updateIspCoverageZoneStatus: (
    zoneId: string,
    status: IspCoverageZone['status'],
    notes?: string
  ) => void;
  addIspPackage: (ispId: string, pkg: Omit<IspPackage, 'id'>) => void;
  addIspTeamMember: (ispId: string, member: Omit<IspTeamMember, 'id'>) => void;
  toggleIspTeamActive: (ispId: string, memberId: string) => void;
  updateIspJobStage: (
    jobId: string,
    stage: IspJobStage,
    developmentNotes: string,
    newEvidence?: Omit<IspJobEvidence, 'id' | 'uploadedAt'>
  ) => void;
  updateIspLeadCoverage: (
    jobId: string,
    leadId: string,
    coverageResult: IspAssignedLead['coverageResult'],
    sendOffer?: boolean,
    packagePreference?: string
  ) => void;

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
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    ...SEED_NOTIFICATIONS,
    ...SEED_EXTRA_NOTIFICATIONS,
  ]);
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

  const [campaignSession, setCampaignSession] = useState({
    loggedIn: true,
    adminName: 'Admin Kampanye',
    roleLabel: 'Koordinator Wilayah Kota Bogor',
    regionScope: 'Kota & Kabupaten Bogor',
  });
  const [campaignAudits, setCampaignAudits] = useState<CampaignAuditEvent[]>(SEED_CAMPAIGN_AUDITS);

  const [ispPartners, setIspPartners] = useState<IspPartner[]>(SEED_ISP_PARTNERS);
  const [ispSession, setIspSession] = useState({
    loggedIn: true,
    ispId: 'isp-nusantara',
    operatorName: 'Rendra Wijaya',
    operatorRole: 'ISP Admin',
  });
  const [ispCoverage, setIspCoverage] = useState<IspCoverageZone[]>(SEED_ISP_COVERAGE);
  const [ispJobs, setIspJobs] = useState<IspJob[]>(SEED_ISP_JOBS);
  const [ispSettlements] = useState<IspSettlement[]>(SEED_ISP_SETTLEMENTS);

  // 1. Sponsorship & CSR state
  const [sponsorSession, setSponsorSession] = useState({
    loggedIn: true,
    userName: 'Budi Santoso',
    roleLabel: 'Partner Sponsor & CSR',
  });
  const [sponsorOrg, setSponsorOrg] = useState<SponsorOrganization>(SEED_SPONSOR_ORG);
  const [sponsorPrograms, setSponsorPrograms] = useState<SponsorProgram[]>(SEED_SPONSOR_PROGRAMS);

  // 2. Geo & Network state
  const [geoSession, setGeoSession] = useState({
    loggedIn: true,
    analystName: 'Admin Geo Network',
    email: 'admin@sejutamasjid.id',
    roleLabel: 'Tim Analitik',
  });
  const [geoRegions] = useState<GeoRegionMetric[]>(SEED_GEO_REGIONS);
  const [geoIspComparisons] = useState<GeoIspComparisonRow[]>(SEED_GEO_ISP_COMPARISONS);

  // 3. Finance state
  const [financeSession, setFinanceSession] = useState({
    loggedIn: true,
    officerName: 'Admin Keuangan',
    email: 'finance@sejutamasjid.id',
    roleLabel: 'Tim Finance',
  });
  const [financeTransactions, setFinanceTransactions] = useState<FinanceTransaction[]>(
    SEED_FINANCE_TRANSACTIONS
  );
  const [financeBudgets, setFinanceBudgets] = useState<FinanceBudget[]>(SEED_FINANCE_BUDGETS);
  const [financePayouts, setFinancePayouts] = useState<FinancePayout[]>(SEED_FINANCE_PAYOUTS);
  const [financeInvoices, setFinanceInvoices] = useState<FinanceInvoice[]>(SEED_FINANCE_INVOICES);
  const [financeContracts, setFinanceContracts] = useState<FinancePartnerContract[]>(
    SEED_FINANCE_CONTRACTS
  );
  const [financeReconciliations, setFinanceReconciliations] = useState<FinanceReconciliation[]>(
    SEED_FINANCE_RECONCILIATIONS
  );
  const [financeAudits, setFinanceAudits] = useState<FinanceAuditEntry[]>(SEED_FINANCE_AUDIT);

  // 4. Notification & Support state
  const [supportSession, setSupportSession] = useState({
    loggedIn: true,
    userName: 'Ahmad Fauzi',
    unitLabel: 'Pengurus Masjid Al-Ikhlas',
  });
  const [supportTickets, setSupportTickets] = useState<PortalSupportTicket[]>(SEED_SUPPORT_TICKETS);
  const [supportLiveChat, setSupportLiveChat] = useState<PortalSupportMessage[]>([
    {
      id: 'lc-1',
      sender: 'Ahmad Fauzi',
      senderRole: 'USER',
      message: "Assalamu'alaikum. Saya ingin menanyakan status instalasi WiFi di Masjid Al-Ikhlas.",
      timestamp: '10:22',
    },
    {
      id: 'lc-2',
      sender: 'Tim Dukungan',
      senderRole: 'SUPPORT_TEAM',
      message:
        "Wa'alaikumsalam, Kak. Terima kasih sudah menghubungi kami. Saat ini jadwal instalasi sedang dalam konfirmasi tim ISP. Kami perkirakan pada 5 Des 2026. Apakah ada hal lain yang bisa kami bantu?",
      timestamp: '10:24',
    },
  ]);
  const [systemServices] = useState<SystemServiceStatusItem[]>(SEED_SYSTEM_SERVICES);
  const [announcements] = useState<PlatformAnnouncement[]>(SEED_ANNOUNCEMENTS);
  const [supportPrefs, setSupportPrefs] = useState<SupportNotificationPrefs>(SEED_SUPPORT_PREFS);
  const [supportFeedbacks, setSupportFeedbacks] = useState<SupportFeedbackEntry[]>([]);

  // 5. Super Admin Control Plane state
  const [adminSession, setAdminSession] = useState({
    loggedIn: true,
    adminName: 'Super Admin',
    email: 'superadmin@sejutamasjid.id',
    mfaVerified: true,
  });
  const [adminUsers, setAdminUsers] = useState<PlatformUserAccount[]>(SEED_ADMIN_USERS);
  const [adminOrgs, setAdminOrgs] = useState<PlatformOrganizationRecord[]>(SEED_ADMIN_ORGS);
  const [nationalPrograms, setNationalPrograms] = useState<PlatformNationalProgram[]>(
    SEED_NATIONAL_PROGRAMS
  );
  const [adminAudits, setAdminAudits] = useState<AdminControlAuditLog[]>(SEED_ADMIN_AUDITS);
  const [platformConfig, setPlatformConfig] = useState<PlatformSystemConfig>(SEED_PLATFORM_CONFIG);
  const [adPlacements, setAdPlacements] = useState<PlatformAdPlacement[]>(SEED_AD_PLACEMENTS);
  const [dsrRequests, setDsrRequests] = useState<PrivacyDsrRequest[]>(SEED_DSR_REQUESTS);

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

  const markAllNotificationsRead = useCallback((scope: NotificationScope) => {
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

  // --- Campaign Management Handlers ---
  const loginCampaignAdmin = useCallback(
    (identifier: string, roleLabel = 'Koordinator Wilayah Kota Bogor') => {
      setCampaignSession({
        loggedIn: true,
        adminName: identifier.includes('@') ? identifier.split('@')[0] : 'Admin Kampanye',
        roleLabel,
        regionScope: 'Kota & Kabupaten Bogor',
      });
      showToast('Berhasil masuk ke Portal Campaign Management.');
    },
    [showToast]
  );

  const logoutCampaignAdmin = useCallback(() => {
    setCampaignSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Anda telah keluar dari Campaign Management.');
  }, [showToast]);

  const createCampaign = useCallback(
    (input: {
      mosqueId: string;
      title: string;
      description: string;
      periodStart: string;
      periodEnd: string;
      targetValidInterests: number;
      bannerUrl: string;
      materials: string[];
      sponsorName?: string | null;
      publishImmediately: boolean;
      targetChangeReason?: string;
    }) => {
      const id = `camp-${Date.now()}`;
      const status: CampaignStatus = input.publishImmediately ? 'COLLECTING' : 'DRAFT';
      const created: Campaign = {
        id,
        mosqueId: input.mosqueId,
        title: input.title,
        description: input.description,
        bannerUrl: input.bannerUrl,
        materials: input.materials,
        targetValidInterests: input.targetValidInterests || 25,
        validInterestsCount: 0,
        rawSubmissionsCount: 0,
        status,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        assignedIspName: null,
        assignedIspId: null,
        sponsorName: input.sponsorName ?? null,
        sponsorDisclosure: input.sponsorName
          ? `Didukung oleh ${input.sponsorName}. Layanan aktif setelah verifikasi instalasi.`
          : 'Program komunitas tanpa donasi uang & bukan kontrak otomatis.',
        freeWifiMonths: 12,
        wifiServiceStatus: 'PENDING_FUNDING',
        activatedAt: null,
        expiresAt: null,
      };
      setCampaigns((prev) => [created, ...prev]);
      setCampaignAudits((prev) => [
        {
          id: `aud-${Date.now()}`,
          campaignId: id,
          actor: campaignSession.adminName,
          action: input.publishImmediately ? 'Kampanye Dipublikasikan' : 'Draft Kampanye Disimpan',
          detail:
            input.targetValidInterests !== 25 && input.targetChangeReason
              ? `Target ${input.targetValidInterests} rumah tangga (${input.targetChangeReason})`
              : `Target standar ${created.targetValidInterests} rumah tangga per masjid.`,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
        ...prev,
      ]);
      showToast(
        input.publishImmediately
          ? 'Kampanye berhasil dipublikasikan dan siap menerima minat warga.'
          : 'Kampanye disimpan sebagai Draf.'
      );
      return created;
    },
    [campaignSession.adminName, showToast]
  );

  const updateCampaign = useCallback(
    (id: string, updates: Partial<Campaign>, auditAction?: string, auditDetail?: string) => {
      setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      if (auditAction) {
        setCampaignAudits((prev) => [
          {
            id: `aud-${Date.now()}`,
            campaignId: id,
            actor: campaignSession.adminName,
            action: auditAction,
            detail: auditDetail || 'Pembaruan kampanye oleh admin.',
            createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
          ...prev,
        ]);
      }
      showToast('Data kampanye berhasil diperbarui.');
    },
    [campaignSession.adminName, showToast]
  );

  const assignIspToCampaign = useCallback(
    (input: {
      campaignId: string;
      ispId: string;
      purpose: string;
      dueDate: string;
      allowedFieldsScope: string;
      reason: string;
    }) => {
      const isp = ispPartners.find((p) => p.id === input.ispId);
      const camp = campaigns.find((c) => c.id === input.campaignId);
      const mosque = mosques.find((m) => m.id === camp?.mosqueId);
      if (!isp || !camp || !mosque) return;

      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === camp.id
            ? {
                ...c,
                assignedIspId: isp.id,
                assignedIspName: isp.companyName,
                status: 'ISP_VALIDATION',
                wifiServiceStatus: 'CONTRACTED',
              }
            : c
        )
      );

      setIspJobs((prev) => {
        const exists = prev.find((j) => j.campaignId === camp.id && j.ispId === isp.id);
        if (exists) {
          return prev.map((j) =>
            j.id === exists.id
              ? {
                  ...j,
                  dueDate: input.dueDate,
                  purpose: input.purpose,
                  allowedFieldsScope: input.allowedFieldsScope,
                }
              : j
          );
        }
        const newJob: IspJob = {
          id: `job-${Date.now()}`,
          campaignId: camp.id,
          mosqueId: mosque.id,
          ispId: isp.id,
          mosqueName: mosque.name,
          city: mosque.city,
          province: mosque.province,
          imageUrl: mosque.imageUrl,
          targetHouseholds: camp.targetValidInterests,
          periodLabel: `${camp.periodStart} s/d ${camp.periodEnd}`,
          picProgram: campaignSession.adminName,
          dueDate: input.dueDate,
          purpose: input.purpose,
          allowedFieldsScope: input.allowedFieldsScope,
          status: 'BARU',
          stage: 'VERIFIKASI_PENUGASAN',
          progressPct: 15,
          developmentNotes: `Penugasan baru dari platform: ${input.reason}`,
          evidenceFiles: [],
          timeline: [
            { stage: 'VERIFIKASI_PENUGASAN', label: 'Verifikasi Penugasan', timestamp: 'Baru ditugaskan', done: false, active: true },
            { stage: 'SURVEY_LOKASI', label: 'Survei Lokasi', timestamp: null, done: false },
            { stage: 'PERSIAPAN_INSTALASI', label: 'Persiapan Instalasi', timestamp: null, done: false },
            { stage: 'INSTALASI_PERANGKAT', label: 'Instalasi Perangkat', timestamp: null, done: false },
            { stage: 'UJI_COBA_AKTIVASI', label: 'Uji Coba & Aktivasi', timestamp: null, done: false },
            { stage: 'LAYANAN_AKTIF', label: 'Layanan Aktif (12 Bulan)', timestamp: null, done: false },
          ],
          assignedLeads: interests
            .filter((i) => i.campaignId === camp.id && i.ispDisclosureConsent && i.status !== 'DITARIK_PEMOHON')
            .map((i) => ({
              id: `lead-${i.id}`,
              maskedName: i.fullName
                .split(' ')
                .map((p) => (p.length <= 2 ? p : `${p.slice(0, 2)}${'*'.repeat(p.length - 2)}`))
                .join(' '),
              district: i.district,
              village: i.village,
              packagePreference: i.packagePreference,
              coverageResult: 'MENUNGGU',
              offerSent: false,
              customerDecision: 'PENDING',
            })),
        };
        return [newJob, ...prev];
      });

      setCampaignAudits((prev) => [
        {
          id: `aud-${Date.now()}`,
          campaignId: camp.id,
          actor: campaignSession.adminName,
          action: `Penetapan ISP: ${isp.companyName}`,
          detail: `${input.reason} (Batas waktu: ${input.dueDate})`,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
        ...prev,
      ]);

      setNotifications((prev) => [
        {
          id: `not-isp-assign-${Date.now()}`,
          scope: 'ISP',
          category: 'Penugasan',
          title: 'Penugasan Kampanye Baru',
          message: `Platform menugaskan Anda untuk validasi & instalasi ${mosque.name}.`,
          timeLabel: 'Baru saja',
          group: 'Hari ini',
          read: false,
          href: '/partner/jobs',
        },
        {
          id: `not-cmp-assign-${Date.now() + 1}`,
          scope: 'CAMPAIGN',
          category: 'Sistem',
          title: 'ISP Mitra Ditetapkan',
          message: `${isp.companyName} ditugaskan untuk ${mosque.name}.`,
          timeLabel: 'Baru saja',
          group: 'Hari ini',
          read: false,
          href: '/campaign/isp-coordination',
        },
        ...prev,
      ]);

      showToast(`${isp.companyName} berhasil ditugaskan ke ${mosque.name}.`);
    },
    [campaignSession.adminName, campaigns, interests, ispPartners, mosques, showToast]
  );

  const updateInterestStatusByCampaignAdmin = useCallback(
    (id: string, status: InterestStatus, note?: string) => {
      setInterests((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status,
            phoneVerified: status === 'TERVERIFIKASI' ? true : item.phoneVerified,
            notes: note ? `${item.notes ? `${item.notes} • ` : ''}[Admin] ${note}` : item.notes,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showToast('Status & catatan data minat diperbarui.');
    },
    [showToast]
  );

  // --- ISP Partner Management Handlers ---
  const loginIspPartner = useCallback(
    (identifier: string) => {
      const found = ispPartners.find(
        (p) => p.email.toLowerCase() === identifier.toLowerCase() || p.id === 'isp-nusantara'
      );
      setIspSession({
        loggedIn: true,
        ispId: found?.id || 'isp-nusantara',
        operatorName: identifier.includes('@') ? identifier.split('@')[0] : 'Rendra Wijaya',
        operatorRole: 'ISP Admin',
      });
      showToast('Berhasil masuk ke ISP Partner Management.');
    },
    [ispPartners, showToast]
  );

  const logoutIspPartner = useCallback(() => {
    setIspSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Anda telah keluar dari ISP Partner Management.');
  }, [showToast]);

  const registerIspPartner = useCallback(
    (input: {
      companyName: string;
      businessType: string;
      nibNumber: string;
      email: string;
      coverageRegions: string[];
      serviceTypes: string[];
      monthlyCapacityLabel: string;
      documents: IspDocument[];
    }) => {
      const id = `isp-${Date.now()}`;
      const newPartner: IspPartner = {
        id,
        companyName: input.companyName,
        businessType: input.businessType,
        nibNumber: input.nibNumber,
        email: input.email,
        phone: '+62 21 0000 0000',
        verificationStatus: 'UNDER_REVIEW',
        coverageRegions: input.coverageRegions,
        serviceTypes: input.serviceTypes,
        monthlyCapacityLabel: input.monthlyCapacityLabel,
        slaPercent: 100,
        documents: input.documents,
        packages: [
          {
            id: `pkg-${Date.now()}`,
            name: 'Paket Standar Rumah 20 Mbps',
            speedMbps: 20,
            monthlyPriceIdr: 185000,
            installFeeIdr: 0,
            serviceType: 'FTTH',
          },
        ],
        teamMembers: [
          {
            id: `it-${Date.now()}`,
            name: 'Admin Pendaftar ISP',
            role: 'ISP Admin',
            phone: '+62 812-0000-0000',
            email: input.email,
            active: true,
          },
        ],
      };
      setIspPartners((prev) => [newPartner, ...prev]);
      setIspSession({
        loggedIn: true,
        ispId: id,
        operatorName: input.companyName,
        operatorRole: 'ISP Admin',
      });
      showToast('Pendaftaran Mitra ISP berhasil dikirim dan berstatus Menunggu Verifikasi (maks. 3x24 jam).');
      return newPartner;
    },
    [showToast]
  );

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

  const addIspCoverageZone = useCallback(
    (zone: Omit<IspCoverageZone, 'id'>) => {
      setIspCoverage((prev) => [{ ...zone, id: `cov-${Date.now()}` }, ...prev]);
      showToast('Wilayah cakupan layanan ISP berhasil disimpan.');
    },
    [showToast]
  );

  const updateIspCoverageZoneStatus = useCallback(
    (zoneId: string, status: IspCoverageZone['status'], notes?: string) => {
      setIspCoverage((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? { ...z, status, notes: notes !== undefined ? notes : z.notes }
            : z
        )
      );
      showToast('Status zona cakupan layanan berhasil diperbarui.');
    },
    [showToast]
  );

  const addIspPackage = useCallback(
    (ispId: string, pkg: Omit<IspPackage, 'id'>) => {
      setIspPartners((prev) =>
        prev.map((p) =>
          p.id === ispId
            ? { ...p, packages: [{ ...pkg, id: `pkg-${Date.now()}` }, ...p.packages] }
            : p
        )
      );
      showToast('Paket layanan internet ISP ditambahkan.');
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

  const updateIspJobStage = useCallback(
    (
      jobId: string,
      stage: IspJobStage,
      developmentNotes: string,
      newEvidence?: Omit<IspJobEvidence, 'id' | 'uploadedAt'>
    ) => {
      const stageOrder: IspJobStage[] = [
        'VERIFIKASI_PENUGASAN',
        'SURVEY_LOKASI',
        'PERSIAPAN_INSTALASI',
        'INSTALASI_PERANGKAT',
        'UJI_COBA_AKTIVASI',
        'LAYANAN_AKTIF',
      ];
      const targetIdx = stageOrder.indexOf(stage);
      const pctMap: Record<IspJobStage, number> = {
        VERIFIKASI_PENUGASAN: 20,
        SURVEY_LOKASI: 38,
        PERSIAPAN_INSTALASI: 58,
        INSTALASI_PERANGKAT: 78,
        UJI_COBA_AKTIVASI: 92,
        LAYANAN_AKTIF: 100,
      };
      const nowLabel = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      setIspJobs((prev) =>
        prev.map((job) => {
          if (job.id !== jobId) return job;
          const nextEvidence = newEvidence
            ? [
                {
                  ...newEvidence,
                  id: `ev-${Date.now()}`,
                  uploadedAt: new Date().toISOString().slice(0, 10),
                },
                ...job.evidenceFiles,
              ]
            : job.evidenceFiles;

          const nextTimeline = job.timeline.map((step, idx) => ({
            ...step,
            done: idx < targetIdx || (stage === 'LAYANAN_AKTIF' && idx === targetIdx),
            active: idx === targetIdx && stage !== 'LAYANAN_AKTIF',
            timestamp:
              idx < targetIdx
                ? step.timestamp || nowLabel
                : idx === targetIdx
                ? stage === 'LAYANAN_AKTIF'
                  ? nowLabel
                  : 'Dalam proses'
                : step.timestamp,
          }));

          return {
            ...job,
            stage,
            status: stage === 'LAYANAN_AKTIF' ? 'SELESAI' : 'BERJALAN',
            progressPct: pctMap[stage],
            developmentNotes,
            evidenceFiles: nextEvidence,
            timeline: nextTimeline,
          };
        })
      );

      setNotifications((prev) => [
        {
          id: `not-isp-upd-${Date.now()}`,
          scope: 'ISP',
          category: 'Penugasan',
          title: 'Progres Instalasi Diperbarui',
          message: `Tahap pekerjaan diperbarui (${developmentNotes.slice(0, 60)}).`,
          timeLabel: 'Baru saja',
          group: 'Hari ini',
          read: false,
          href: `/partner/installations/${jobId}`,
        },
        ...prev,
      ]);

      showToast('Update progres & dokumentasi instalasi berhasil disimpan.');
    },
    [showToast]
  );

  const updateIspLeadCoverage = useCallback(
    (
      jobId: string,
      leadId: string,
      coverageResult: IspAssignedLead['coverageResult'],
      sendOffer = false,
      packagePreference?: string
    ) => {
      setIspJobs((prev) =>
        prev.map((job) =>
          job.id === jobId
            ? {
                ...job,
                assignedLeads: job.assignedLeads.map((lead) =>
                  lead.id === leadId
                    ? {
                        ...lead,
                        coverageResult,
                        packagePreference: packagePreference || lead.packagePreference,
                        offerSent: sendOffer ? true : lead.offerSent,
                      }
                    : lead
                ),
              }
            : job
        )
      );
      showToast(
        sendOffer
          ? 'Hasil coverage disimpan dan penawaran paket resmi dikirim melalui alur platform.'
          : 'Hasil pengecekan coverage rumah tangga diperbarui.'
      );
    },
    [showToast]
  );

  // --- 1. Sponsorship & CSR Handlers ---
  const loginSponsor = useCallback(
    (identifier: string) => {
      setSponsorSession({
        loggedIn: true,
        userName: identifier.includes('@') ? identifier.split('@')[0] : 'Budi Santoso',
        roleLabel: 'Partner Sponsor & CSR',
      });
      showToast('Berhasil masuk ke Portal Sponsorship & CSR.');
    },
    [showToast]
  );

  const logoutSponsor = useCallback(() => {
    setSponsorSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Sesi Sponsorship & CSR ditutup.');
  }, [showToast]);

  const registerSponsorOrg = useCallback(
    (input: {
      name: string;
      category: SponsorOrganization['category'];
      supportTypeLabel: string;
      email: string;
      phone: string;
      legalDocName: string;
      initialProgramType: SponsorProgram['programType'];
      supportForm: SponsorProgram['supportForm'];
      estimatedAmountIdr: number;
      targetMosques: number;
    }) => {
      const orgId = `spn-${Date.now()}`;
      setSponsorOrg({
        id: orgId,
        name: input.name,
        category: input.category,
        supportTypeLabel: input.supportTypeLabel,
        email: input.email,
        phone: input.phone,
        legalDocName: input.legalDocName || 'NIB_Perusahaan.pdf',
        legalDocSize: '2,4 MB',
        verified: false,
        availableBalanceIdr: input.estimatedAmountIdr,
        teamMembers: [
          { id: `stm-${Date.now()}`, name: input.name, role: 'Sponsor Admin', email: input.email, active: true },
        ],
      });
      const createdProg: SponsorProgram = {
        id: `spg-${Date.now()}`,
        sponsorId: orgId,
        sponsorName: input.name,
        title: input.initialProgramType,
        programType: input.initialProgramType,
        supportForm: input.supportForm,
        periodStart: '1 Nov 2026',
        periodEnd: '30 Apr 2027',
        targetMosques: input.targetMosques,
        estimatedHouseholds: input.targetMosques * 25,
        fundingAmountIdr: input.estimatedAmountIdr,
        realizedAmountIdr: 0,
        realizationPct: 0,
        status: 'MENUNGGU_VERIFIKASI',
        restrictedFundsRule: 'Dana terikat sesuai persetujuan awal; menunggu verifikasi legalitas oleh platform.',
        agreementDocName: `Draft_PKS_${input.name.replace(/\s+/g, '_')}.pdf`,
        publishedPublicly: false,
        matchedMosqueIds: [],
        activeMosqueCount: 0,
        inProgressMosqueCount: 0,
        stageProgress: [
          { label: 'Penetapan Masjid', done: 0, total: input.targetMosques },
          { label: 'Instalasi & Aktivasi', done: 0, total: input.targetMosques },
          { label: 'Verifikasi Layanan', done: 0, total: input.targetMosques },
        ],
        activities: [
          {
            id: `act-new-${Date.now()}`,
            title: 'Pengajuan Program Diterima',
            date: 'Baru saja',
            detail: 'Menunggu peninjauan legalitas & persetujuan PKS oleh tim platform.',
            mosqueName: `${input.targetMosques} Masjid Target`,
          },
        ],
        imageUrl: '/images/mosque_al_ikhlas.jpg',
      };
      setSponsorPrograms((prev) => [createdProg, ...prev]);
      showToast('Pendaftaran Sponsor & pengajuan program CSR berhasil dikirim.');
      return createdProg;
    },
    [showToast]
  );

  const createSponsorProgram = useCallback(
    (input: {
      title: string;
      programType: SponsorProgram['programType'];
      supportForm: SponsorProgram['supportForm'];
      fundingAmountIdr: number;
      targetMosques: number;
      periodStart: string;
      periodEnd: string;
    }) => {
      const created: SponsorProgram = {
        id: `spg-${Date.now()}`,
        sponsorId: sponsorOrg.id,
        sponsorName: sponsorOrg.name,
        title: input.title,
        programType: input.programType,
        supportForm: input.supportForm,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        targetMosques: input.targetMosques,
        estimatedHouseholds: input.targetMosques * 25,
        fundingAmountIdr: input.fundingAmountIdr,
        realizedAmountIdr: 0,
        realizationPct: 0,
        status: 'AKTIF',
        restrictedFundsRule:
          'Dana terikat untuk program terpilih. Alokasi masjid divalidasi terhadap saldo tersedia.',
        agreementDocName: `PKS_${input.title.replace(/\s+/g, '_')}.pdf`,
        publishedPublicly: true,
        matchedMosqueIds: [],
        activeMosqueCount: 0,
        inProgressMosqueCount: input.targetMosques,
        stageProgress: [
          { label: 'Penetapan Masjid', done: 0, total: input.targetMosques },
          { label: 'Instalasi & Aktivasi', done: 0, total: input.targetMosques },
          { label: 'Verifikasi Layanan', done: 0, total: input.targetMosques },
        ],
        activities: [
          {
            id: `act-spg-${Date.now()}`,
            title: 'Program CSR Dibuat',
            date: 'Baru saja',
            detail: `Target dukungan ${input.targetMosques} masjid siap dipasangkan.`,
            mosqueName: 'Menunggu Matching',
          },
        ],
        imageUrl: '/images/mosque_al_ikhlas.jpg',
      };
      setSponsorPrograms((prev) => [created, ...prev]);
      showToast('Program CSR baru berhasil ditambahkan.');
      return created;
    },
    [sponsorOrg.id, sponsorOrg.name, showToast]
  );

  const applySponsorMosqueMatching = useCallback(
    (programId: string, mosqueIds: string[]) => {
      setSponsorPrograms((prev) =>
        prev.map((prog) => {
          if (prog.id !== programId) return prog;
          const total = Math.max(prog.targetMosques, mosqueIds.length);
          return {
            ...prog,
            matchedMosqueIds: mosqueIds,
            stageProgress: prog.stageProgress.map((st, idx) =>
              idx === 0 ? { ...st, done: Math.min(total, mosqueIds.length), total } : st
            ),
            activities: [
              {
                id: `act-match-${Date.now()}`,
                title: 'Alokasi Masjid Diperbarui',
                date: 'Baru saja',
                detail: `${mosqueIds.length} masjid dialokasikan untuk program ${prog.title}.`,
                mosqueName: `${mosqueIds.length} Masjid Terpilih`,
              },
              ...prog.activities,
            ],
          };
        })
      );
      showToast(`${mosqueIds.length} masjid berhasil dialokasikan ke program sponsor.`);
    },
    [showToast]
  );

  const toggleSponsorProgramVisibility = useCallback(
    (programId: string) => {
      setSponsorPrograms((prev) =>
        prev.map((p) => (p.id === programId ? { ...p, publishedPublicly: !p.publishedPublicly } : p))
      );
      showToast('Pengaturan publikasi program diperbarui.');
    },
    [showToast]
  );

  const renewSponsorProgram = useCallback(
    (programId: string, additionalMonths: number, additionalFundingIdr: number, note: string) => {
      setSponsorPrograms((prev) =>
        prev.map((prog) => {
          if (prog.id !== programId) return prog;
          const nextFunding = prog.fundingAmountIdr + Math.max(0, additionalFundingIdr);
          const nextPct = Math.min(100, Math.round((prog.realizedAmountIdr / Math.max(1, nextFunding)) * 100));
          return {
            ...prog,
            status: 'AKTIF',
            periodEnd: `Perpanjangan +${additionalMonths} Bulan`,
            fundingAmountIdr: nextFunding,
            realizationPct: nextPct,
            activities: [
              {
                id: `act-ren-${Date.now()}`,
                title: `Perpanjangan Dukungan (+${additionalMonths} Bulan)`,
                date: 'Baru saja',
                detail: `${note || 'Komitmen perpanjangan program CSR telah diajukan.'} Nilai tambahan Rp ${additionalFundingIdr.toLocaleString('id-ID')}.`,
                mosqueName: `${prog.targetMosques} Masjid Program`,
              },
              ...prog.activities,
            ],
          };
        })
      );
      showToast(`Permohonan perpanjangan +${additionalMonths} bulan berhasil dicatat.`);
    },
    [showToast]
  );

  const updateSponsorOrgProfile = useCallback(
    (updates: Partial<SponsorOrganization>) => {
      setSponsorOrg((prev) => ({ ...prev, ...updates }));
      showToast('Profil organisasi sponsor diperbarui.');
    },
    [showToast]
  );

  // --- 2. Geo & Network Handlers ---
  const loginGeoAnalyst = useCallback(
    (identifier: string) => {
      setGeoSession({
        loggedIn: true,
        analystName: identifier.includes('@') ? identifier.split('@')[0] : 'Admin Geo Network',
        email: identifier.includes('@') ? identifier : 'admin@sejutamasjid.id',
        roleLabel: 'Tim Analitik',
      });
      showToast('Berhasil masuk ke Geographic & Network Intelligence.');
    },
    [showToast]
  );

  const logoutGeoAnalyst = useCallback(() => {
    setGeoSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Sesi Geographic & Network Intelligence ditutup.');
  }, [showToast]);

  // --- 3. Finance Management Handlers ---
  const loginFinanceOfficer = useCallback(
    (identifier: string) => {
      setFinanceSession({
        loggedIn: true,
        officerName: identifier.includes('@') ? identifier.split('@')[0] : 'Admin Keuangan',
        email: identifier.includes('@') ? identifier : 'finance@sejutamasjid.id',
        roleLabel: 'Tim Finance',
      });
      showToast('Berhasil masuk ke Finance Management.');
    },
    [showToast]
  );

  const logoutFinanceOfficer = useCallback(() => {
    setFinanceSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Sesi Finance Management ditutup.');
  }, [showToast]);

  const recordFinanceTransaction = useCallback(
    (input: Omit<FinanceTransaction, 'id' | 'timestamp' | 'referenceCode'>) => {
      const refPrefix = input.kind === 'PENERIMAAN' ? 'SPN' : 'PAY';
      const created: FinanceTransaction = {
        ...input,
        id: `trx-${Date.now()}`,
        timestamp: `${input.dateLabel}, ${new Date().toTimeString().slice(0, 5)}`,
        referenceCode: `${refPrefix}-2026-${Math.floor(100 + Math.random() * 900)}`,
      };
      setFinanceTransactions((prev) => [created, ...prev]);
      setFinanceAudits((prev) => [
        {
          id: `fa-${Date.now()}`,
          category: 'Log Aktivitas',
          title: `Entri Ledger ${input.kind === 'PENERIMAAN' ? 'Penerimaan' : 'Penyaluran'} ${created.referenceCode}`,
          actor: financeSession.officerName,
          detail: `${input.partyName} — Rp ${input.amountIdr.toLocaleString('id-ID')}`,
          timestamp: 'Baru saja',
          status: 'Terverifikasi',
        },
        ...prev,
      ]);
      showToast(`Transaksi ${created.referenceCode} dicatat ke ledger.`);
      return created;
    },
    [financeSession.officerName, showToast]
  );

  const reverseFinanceTransaction = useCallback(
    (trxId: string, reason: string) => {
      const orig = financeTransactions.find((t) => t.id === trxId);
      if (!orig) return;
      const rev: FinanceTransaction = {
        id: `trx-rev-${Date.now()}`,
        kind: orig.kind === 'PENERIMAAN' ? 'PENYALURAN' : 'PENERIMAAN',
        category: orig.category,
        partyName: `Koreksi/Reversal: ${orig.partyName}`,
        description: `Reversal atas ${orig.referenceCode}: ${reason}`,
        amountIdr: orig.amountIdr,
        dateLabel: 'Hari ini',
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        method: orig.method,
        destinationAccount: orig.destinationAccount,
        referenceCode: `REV-${orig.referenceCode}`,
        programId: orig.programId,
        status: 'Reversal',
      };
      setFinanceTransactions((prev) => [rev, ...prev]);
      setFinanceAudits((prev) => [
        {
          id: `fa-rev-${Date.now()}`,
          category: 'Jejak Persetujuan',
          title: `Jurnal Penyesuaian (Reversal) ${orig.referenceCode}`,
          actor: financeSession.officerName,
          detail: `Catatan append-only tanpa menghapus entri asli. Alasan: ${reason}`,
          timestamp: 'Baru saja',
          status: 'Terverifikasi',
        },
        ...prev,
      ]);
      showToast(`Jurnal reversal untuk ${orig.referenceCode} dicatat tanpa menghapus baris asli.`);
    },
    [financeSession.officerName, financeTransactions, showToast]
  );

  const createFinanceBudget = useCallback(
    (input: {
      programTitle: string;
      period: string;
      allocatedIdr: number;
      status: FinanceBudget['status'];
    }) => {
      const created: FinanceBudget = {
        id: `bud-${Date.now()}`,
        programTitle: input.programTitle,
        period: input.period,
        allocatedIdr: input.allocatedIdr,
        realizedIdr: 0,
        realizationPct: 0,
        status: input.status,
        imageUrl: '/images/mosque_banner_program.jpg',
        lineItems: [
          {
            id: `li-${Date.now()}`,
            label: 'Alokasi Utama Program & Instalasi',
            plannedIdr: input.allocatedIdr,
            spentIdr: 0,
          },
        ],
      };
      setFinanceBudgets((prev) => [created, ...prev]);
      showToast(`Anggaran "${input.programTitle}" berhasil ditambahkan.`);
    },
    [showToast]
  );

  const createFinancePayout = useCallback(
    (input: {
      partnerName: string;
      partnerType: 'ISP' | 'Vendor';
      description: string;
      mosqueCount: number;
      amountIdr: number;
      activationEvidenceVerified: boolean;
    }) => {
      const created: FinancePayout = {
        id: `pay-${Date.now()}`,
        ...input,
        status: 'Menunggu',
        requestedBy: financeSession.officerName,
        approvedBy: null,
        requestedAt: 'Baru saja',
      };
      setFinancePayouts((prev) => [created, ...prev]);
      showToast('Pengajuan payout mitra dibuat (menunggu persetujuan lapis kedua).');
    },
    [financeSession.officerName, showToast]
  );

  const approveFinancePayout = useCallback(
    (payoutId: string, approverName: string) => {
      setFinancePayouts((prev) =>
        prev.map((p) => {
          if (p.id !== payoutId) return p;
          if (!p.activationEvidenceVerified) return p;
          return {
            ...p,
            status: p.status === 'Menunggu' ? 'Diproses' : 'Selesai',
            approvedBy: approverName,
          };
        })
      );
      setFinanceAudits((prev) => [
        {
          id: `fa-pay-${Date.now()}`,
          category: 'Jejak Persetujuan',
          title: `Persetujuan Payout Dual-Control (${payoutId})`,
          actor: approverName,
          detail: 'Checker terpisah memverifikasi bukti aktivasi sebelum pencairan.',
          timestamp: 'Baru saja',
          status: 'Terverifikasi',
        },
        ...prev,
      ]);
      showToast('Payout disetujui melalui kontrol lapis kedua.');
    },
    [showToast]
  );

  const uploadFinanceInvoice = useCallback(
    (input: Omit<FinanceInvoice, 'id'>) => {
      setFinanceInvoices((prev) => [{ ...input, id: `inv-${Date.now()}` }, ...prev]);
      showToast(`Invoice ${input.invoiceNumber} berhasil diunggah.`);
    },
    [showToast]
  );

  const approveFinanceInvoice = useCallback(
    (invoiceId: string) => {
      setFinanceInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: 'Lunas' } : inv))
      );
      showToast('Status invoice diperbarui menjadi Lunas.');
    },
    [showToast]
  );

  const addFinanceContract = useCallback(
    (input: Omit<FinancePartnerContract, 'id'>) => {
      setFinanceContracts((prev) => [{ ...input, id: `con-${Date.now()}` }, ...prev]);
      showToast(`Kontrak mitra ${input.name} ditambahkan.`);
    },
    [showToast]
  );

  const runFinanceReconciliation = useCallback(
    (sourceType: FinanceReconciliation['sourceType'], period: string) => {
      const bankTotal = financeTransactions
        .filter((t) => t.kind === 'PENERIMAAN' && t.status !== 'Reversal')
        .reduce((a, b) => a + b.amountIdr, 0);
      setFinanceReconciliations((prev) => [
        {
          id: `rec-${Date.now()}`,
          period,
          sourceType,
          status: 'Selesai',
          matchedCount: financeTransactions.length + 118,
          bankTotalIdr: bankTotal || 2000000000,
          systemTotalIdr: bankTotal || 2000000000,
          varianceIdr: 0,
          lastRunAt: 'Baru saja',
        },
        ...prev,
      ]);
      showToast(`Rekonsiliasi ${sourceType} (${period}) selesai dengan selisih Rp 0.`);
    },
    [financeTransactions, showToast]
  );

  // --- 4. Notification & Support Handlers ---
  const loginSupportPortal = useCallback(
    (identifier: string) => {
      setSupportSession({
        loggedIn: true,
        userName: identifier.includes('@') ? identifier.split('@')[0] : 'Ahmad Fauzi',
        unitLabel: 'Pengurus Masjid Al-Ikhlas',
      });
      showToast('Berhasil masuk ke Portal Notification & Support.');
    },
    [showToast]
  );

  const logoutSupportPortal = useCallback(() => {
    setSupportSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Sesi Notification & Support ditutup.');
  }, [showToast]);

  const createPortalSupportTicket = useCallback(
    (input: {
      category: PortalSupportTicket['category'];
      title: string;
      description: string;
      attachmentName?: string | null;
    }) => {
      const code = `#TK-2026-0${Math.floor(185 + Math.random() * 800)}`;
      const created: PortalSupportTicket = {
        id: `stkt-${Date.now()}`,
        ticketCode: code,
        category: input.category,
        title: input.title,
        description: input.description,
        attachmentName: input.attachmentName,
        status: 'Menunggu Respon',
        createdAt: 'Baru saja',
        messages: [],
      };
      setSupportTickets((prev) => [created, ...prev]);
      showToast(`Tiket bantuan ${code} berhasil dikirim ke tim dukungan.`);
      return created;
    },
    [showToast]
  );

  const replyPortalSupportTicket = useCallback(
    (ticketId: string, message: string) => {
      const now = new Date().toTimeString().slice(0, 5);
      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status: 'Dalam Proses',
                messages: [
                  ...t.messages,
                  {
                    id: `tmsg-${Date.now()}`,
                    sender: supportSession.userName,
                    senderRole: 'USER',
                    message,
                    timestamp: `Hari ini, ${now}`,
                  },
                ],
              }
            : t
        )
      );
      showToast('Pesan balasan tiket terkirim.');
    },
    [supportSession.userName, showToast]
  );

  const sendSupportLiveChat = useCallback(
    (message: string) => {
      const now = new Date().toTimeString().slice(0, 5);
      const userMsg: PortalSupportMessage = {
        id: `lc-u-${Date.now()}`,
        sender: supportSession.userName,
        senderRole: 'USER',
        message,
        timestamp: now,
      };
      const autoAck: PortalSupportMessage = {
        id: `lc-s-${Date.now() + 1}`,
        sender: 'Tim Dukungan',
        senderRole: 'SUPPORT_TEAM',
        message:
          'Pesan Anda telah diterima oleh Tim Dukungan Platform. Kami sedang memeriksa data terkait dan segera menghubungi Anda kembali.',
        timestamp: now,
      };
      setSupportLiveChat((prev) => [...prev, userMsg, autoAck]);
    },
    [supportSession.userName]
  );

  const updateSupportPrefs = useCallback(
    (updates: Partial<SupportNotificationPrefs>) => {
      setSupportPrefs((prev) => ({ ...prev, ...updates }));
      showToast('Preferensi notifikasi disimpan.');
    },
    [showToast]
  );

  const submitPlatformFeedback = useCallback(
    (input: { category: string; message: string; rating: number }) => {
      const entry: SupportFeedbackEntry = {
        id: `fb-${Date.now()}`,
        category: input.category,
        message: input.message,
        rating: input.rating,
        createdAt: 'Baru saja',
      };
      setSupportFeedbacks((prev) => [entry, ...prev]);
      showToast(`Terima kasih! Masukan (${input.category}, ${input.rating}/5) telah dicatat.`);
      return entry;
    },
    [showToast]
  );

  // --- 5. Super Admin Control Plane Handlers ---
  const loginSuperAdmin = useCallback(
    (identifier: string, mfaMethod = 'Authenticator / Biometrik') => {
      setAdminSession({
        loggedIn: true,
        adminName: identifier.includes('@') ? identifier.split('@')[0] : 'Super Admin',
        email: identifier.includes('@') ? identifier : 'superadmin@sejutamasjid.id',
        mfaVerified: true,
      });
      setAdminAudits((prev) => [
        {
          id: `adm-log-${Date.now()}`,
          domain: 'Keamanan',
          action: `Sesi Super Admin Dibuka (${mfaMethod})`,
          actor: 'Super Admin',
          reason: 'Login terverifikasi MFA pada Control Plane.',
          timestamp: 'Baru saja',
          severity: 'Info',
        },
        ...prev,
      ]);
      showToast('Berhasil masuk ke Super Admin Control Plane.');
    },
    [showToast]
  );

  const logoutSuperAdmin = useCallback(() => {
    setAdminSession((prev) => ({ ...prev, loggedIn: false }));
    showToast('Sesi Super Admin Control Plane ditutup.');
  }, [showToast]);

  const addAdminUser = useCallback(
    (input: Omit<PlatformUserAccount, 'id' | 'lastActive'>) => {
      setAdminUsers((prev) => [
        { ...input, id: `usr-${Date.now()}`, lastActive: 'Baru ditambahkan' },
        ...prev,
      ]);
      setAdminAudits((prev) => [
        {
          id: `adm-u-${Date.now()}`,
          domain: 'Audit',
          action: `Tambah Pengguna: ${input.name} (${input.role})`,
          actor: adminSession.adminName,
          reason: `Pemberian peran awal di ${input.organization}`,
          timestamp: 'Baru saja',
          severity: 'Sensitif',
        },
        ...prev,
      ]);
      showToast(`Pengguna ${input.name} berhasil ditambahkan.`);
    },
    [adminSession.adminName, showToast]
  );

  const updateAdminUserRole = useCallback(
    (userId: string, role: PlatformUserAccount['role'], reason: string) => {
      setAdminUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      setAdminAudits((prev) => [
        {
          id: `adm-r-${Date.now()}`,
          domain: 'Keamanan',
          action: `Perubahan Role Pengguna -> ${role}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Sensitif',
        },
        ...prev,
      ]);
      showToast('Perubahan role pengguna disimpan & dicatat di audit log.');
    },
    [adminSession.adminName, showToast]
  );

  const updateAdminOrgStatus = useCallback(
    (orgId: string, status: PlatformOrganizationRecord['status'], reason: string) => {
      setAdminOrgs((prev) => prev.map((o) => (o.id === orgId ? { ...o, status } : o)));
      setAdminAudits((prev) => [
        {
          id: `adm-o-${Date.now()}`,
          domain: 'Kepatuhan',
          action: `Status Organisasi (${orgId}) -> ${status}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Peringatan',
        },
        ...prev,
      ]);
      showToast(`Status organisasi diperbarui menjadi ${status}.`);
    },
    [adminSession.adminName, showToast]
  );

  const addAdminOrg = useCallback(
    (input: Omit<PlatformOrganizationRecord, 'id' | 'registeredAt'>) => {
      setAdminOrgs((prev) => [
        { ...input, id: `org-${Date.now()}`, registeredAt: 'Hari ini' },
        ...prev,
      ]);
      showToast(`Organisasi ${input.name} ditambahkan ke direktori platform.`);
    },
    [showToast]
  );

  const createNationalProgram = useCallback(
    (input: Omit<PlatformNationalProgram, 'id'>) => {
      setNationalPrograms((prev) => [{ ...input, id: `nat-${Date.now()}` }, ...prev]);
      showToast(`Program nasional ${input.title} berhasil dibuat.`);
    },
    [showToast]
  );

  const approveCampaignActivationByAdmin = useCallback(
    (campaignId: string, reason: string) => {
      const today = new Date().toISOString().slice(0, 10);
      const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaignId
            ? {
                ...c,
                status: 'ACTIVE',
                wifiServiceStatus: 'ACTIVE',
                activatedAt: today,
                expiresAt: nextYear,
              }
            : c
        )
      );
      setAdminAudits((prev) => [
        {
          id: `adm-act-${Date.now()}`,
          domain: 'Audit',
          action: `Aktivasi WiFi Masjid 12 Bulan (${campaignId})`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Info',
        },
        ...prev,
      ]);
      showToast('Bukti instalasi disahkan. Layanan WiFi gratis 12 bulan kini Aktif.');
    },
    [adminSession.adminName, showToast]
  );

  const bulkUpdateAdminUsers = useCallback(
    (userIds: string[], status: PlatformUserAccount['status'], reason: string) => {
      setAdminUsers((prev) =>
        prev.map((u) => (userIds.includes(u.id) ? { ...u, status } : u))
      );
      setAdminAudits((prev) => [
        {
          id: `adm-bu-${Date.now()}`,
          domain: 'Keamanan',
          action: `Aksi Massal ${userIds.length} Pengguna -> ${status}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: status === 'Ditangguhkan' ? 'Sensitif' : 'Peringatan',
        },
        ...prev,
      ]);
      showToast(`${userIds.length} akun pengguna diperbarui ke status ${status}.`);
    },
    [adminSession.adminName, showToast]
  );

  const bulkUpdateAdminOrgs = useCallback(
    (orgIds: string[], status: PlatformOrganizationRecord['status'], reason: string) => {
      setAdminOrgs((prev) =>
        prev.map((o) => (orgIds.includes(o.id) ? { ...o, status } : o))
      );
      setAdminAudits((prev) => [
        {
          id: `adm-bo-${Date.now()}`,
          domain: 'Kepatuhan',
          action: `Aksi Massal ${orgIds.length} Organisasi -> ${status}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Peringatan',
        },
        ...prev,
      ]);
      showToast(`${orgIds.length} organisasi diperbarui menjadi ${status}.`);
    },
    [adminSession.adminName, showToast]
  );

  const updateCampaignStatusByAdmin = useCallback(
    (campaignId: string, status: CampaignStatus, reason: string) => {
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status } : c))
      );
      setAdminAudits((prev) => [
        {
          id: `adm-cs-${Date.now()}`,
          domain: 'Audit',
          action: `Status Kampanye (${campaignId}) -> ${status}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Peringatan',
        },
        ...prev,
      ]);
      showToast(`Status kampanye diperbarui menjadi ${status}.`);
    },
    [adminSession.adminName, showToast]
  );

  const updateAdPlacementStatus = useCallback(
    (adId: string, status: PlatformAdPlacement['status'], reason: string) => {
      setAdPlacements((prev) =>
        prev.map((ad) => (ad.id === adId ? { ...ad, status } : ad))
      );
      setAdminAudits((prev) => [
        {
          id: `adm-ad-${Date.now()}`,
          domain: 'Kepatuhan',
          action: `Moderasi Penempatan Sponsor/Iklan (${adId}) -> ${status}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Info',
        },
        ...prev,
      ]);
      showToast(`Status slot sponsor/iklan diperbarui menjadi ${status}.`);
    },
    [adminSession.adminName, showToast]
  );

  const resolveDsrRequest = useCallback(
    (dsrId: string, status: PrivacyDsrRequest['status'], reason: string) => {
      setDsrRequests((prev) =>
        prev.map((d) => (d.id === dsrId ? { ...d, status } : d))
      );
      setAdminAudits((prev) => [
        {
          id: `adm-dsr-${Date.now()}`,
          domain: 'Kepatuhan',
          action: `Penanganan Permintaan Privasi DSR (${dsrId}) -> ${status}`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Sensitif',
        },
        ...prev,
      ]);
      showToast(`Permintaan privasi DSR diperbarui menjadi ${status}.`);
    },
    [adminSession.adminName, showToast]
  );

  const recordAdminAuditExport = useCallback(
    (scopeLabel: string, format: 'CSV' | 'PDF', reason: string) => {
      setAdminAudits((prev) => [
        {
          id: `adm-exp-${Date.now()}`,
          domain: 'Kepatuhan',
          action: `Ekspor Log Audit Terkendali (${scopeLabel} • ${format})`,
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Sensitif',
        },
        ...prev,
      ]);
      showToast(`Ekspor log audit ${format} (${scopeLabel}) disahkan dan dicatat.`);
    },
    [adminSession.adminName, showToast]
  );

  const updatePlatformConfig = useCallback(
    (updates: Partial<PlatformSystemConfig>, reason: string) => {
      setPlatformConfig((prev) => ({ ...prev, ...updates }));
      setAdminAudits((prev) => [
        {
          id: `adm-cfg-${Date.now()}`,
          domain: 'Kepatuhan',
          action: 'Pembaruan Konfigurasi Sistem Global',
          actor: adminSession.adminName,
          reason,
          timestamp: 'Baru saja',
          severity: 'Sensitif',
        },
        ...prev,
      ]);
      showToast('Konfigurasi platform disimpan dan tercatat di log audit.');
    },
    [adminSession.adminName, showToast]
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
        campaignSession,
        campaignAudits,
        loginCampaignAdmin,
        logoutCampaignAdmin,
        createCampaign,
        updateCampaign,
        assignIspToCampaign,
        updateInterestStatusByCampaignAdmin,
        ispPartners,
        ispSession,
        ispCoverage,
        ispJobs,
        ispSettlements,
        loginIspPartner,
        logoutIspPartner,
        registerIspPartner,
        updateIspPartnerProfile,
        updateIspDocument,
        addIspCoverageZone,
        updateIspCoverageZoneStatus,
        addIspPackage,
        addIspTeamMember,
        toggleIspTeamActive,
        updateIspJobStage,
        updateIspLeadCoverage,
        sponsorSession,
        sponsorOrg,
        sponsorPrograms,
        loginSponsor,
        logoutSponsor,
        registerSponsorOrg,
        createSponsorProgram,
        applySponsorMosqueMatching,
        toggleSponsorProgramVisibility,
        renewSponsorProgram,
        updateSponsorOrgProfile,
        geoSession,
        geoRegions,
        geoIspComparisons,
        loginGeoAnalyst,
        logoutGeoAnalyst,
        financeSession,
        financeTransactions,
        financeBudgets,
        financePayouts,
        financeInvoices,
        financeContracts,
        financeReconciliations,
        financeAudits,
        loginFinanceOfficer,
        logoutFinanceOfficer,
        recordFinanceTransaction,
        reverseFinanceTransaction,
        createFinanceBudget,
        createFinancePayout,
        approveFinancePayout,
        uploadFinanceInvoice,
        approveFinanceInvoice,
        addFinanceContract,
        runFinanceReconciliation,
        supportSession,
        supportTickets,
        supportLiveChat,
        systemServices,
        announcements,
        supportPrefs,
        supportFeedbacks,
        loginSupportPortal,
        logoutSupportPortal,
        createPortalSupportTicket,
        replyPortalSupportTicket,
        sendSupportLiveChat,
        updateSupportPrefs,
        submitPlatformFeedback,
        adminSession,
        adminUsers,
        adminOrgs,
        nationalPrograms,
        adminAudits,
        platformConfig,
        adPlacements,
        dsrRequests,
        loginSuperAdmin,
        logoutSuperAdmin,
        addAdminUser,
        updateAdminUserRole,
        bulkUpdateAdminUsers,
        updateAdminOrgStatus,
        bulkUpdateAdminOrgs,
        addAdminOrg,
        createNationalProgram,
        approveCampaignActivationByAdmin,
        updateCampaignStatusByAdmin,
        updateAdPlacementStatus,
        resolveDsrRequest,
        recordAdminAuditExport,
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
