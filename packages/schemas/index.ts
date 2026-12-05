export type CampaignStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'COLLECTING'
  | 'TARGET_REACHED'
  | 'ISP_VALIDATION'
  | 'CUSTOMER_CONFIRMATION'
  | 'INSTALLATION'
  | 'ACTIVATION_PENDING'
  | 'ACTIVE'
  | 'RENEWAL_REVIEW'
  | 'RENEWED'
  | 'EXPIRED'
  | 'PAUSED'
  | 'CANCELLED';

export type MosqueVerificationStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'CHANGES_REQUIRED'
  | 'REJECTED';

export type InterestStatus =
  | 'MINAT_DITERIMA'
  | 'VERIFIKASI_DATA'
  | 'TERVERIFIKASI'
  | 'MENUNGGU_TARGET'
  | 'PENUGASAN_ISP'
  | 'PENJADWALAN_INSTALASI'
  | 'AKTIF'
  | 'DITARIK_PEMOHON'
  | 'DITOLAK';

export type WifiServiceStatus =
  | 'PENDING_FUNDING'
  | 'CONTRACTED'
  | 'SCHEDULED'
  | 'INSTALLED'
  | 'ACTIVATION_PENDING'
  | 'ACTIVE'
  | 'RENEWAL_DUE'
  | 'EXPIRED';

export interface MosqueFacility {
  id: string;
  label: string;
  detail: string;
  available: boolean;
  iconName: 'building' | 'car' | 'droplets' | 'users' | 'accessibility' | 'wifi';
}

export interface Mosque {
  id: string;
  slug: string;
  name: string;
  type: string;
  address: string;
  village: string;
  district: string;
  city: string;
  province: string;
  phone: string;
  email: string;
  establishedYear: number;
  capacity: number;
  managerName: string;
  chairmanName: string;
  description: string;
  imageUrl: string;
  verificationStatus: MosqueVerificationStatus;
  lat: number;
  lng: number;
  distanceKm: number;
  facilities: MosqueFacility[];
}

export interface Campaign {
  id: string;
  mosqueId: string;
  title: string;
  description?: string;
  bannerUrl?: string;
  materials?: string[];
  targetValidInterests: number; // Default program: 25
  validInterestsCount: number;
  rawSubmissionsCount: number;
  status: CampaignStatus;
  periodStart: string;
  periodEnd: string;
  assignedIspName: string | null;
  assignedIspId?: string | null;
  sponsorName: string | null;
  sponsorDisclosure: string | null;
  freeWifiMonths: number; // Default program: 12 bulan setelah aktivasi terverifikasi
  wifiServiceStatus: WifiServiceStatus;
  activatedAt: string | null;
  expiresAt: string | null;
}

export interface HouseholdInterest {
  id: string;
  trackingCode: string;
  mosqueId: string;
  campaignId: string;
  fullName: string;
  phone: string;
  phoneVerified: boolean;
  province: string;
  city: string;
  district: string;
  village: string;
  address: string;
  lat?: number;
  lng?: number;
  householdSize: number;
  packagePreference: string;
  ispPreference: string;
  notes: string;
  source?: 'Formulir Online' | 'Input Koordinator';
  privacyNoticeAccepted: boolean;
  ispDisclosureConsent: boolean;
  marketingConsent: boolean;
  consentVersion: string;
  status: InterestStatus;
  ispOfferStatus?: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt: string;
  updatedAt: string;
}

export interface MosqueStaffMember {
  id: string;
  mosqueId: string;
  name: string;
  role: 'Ketua DKM' | 'Sekretaris' | 'Bendahara' | 'Humas' | 'Staf Teknis';
  phone: string;
  email: string;
  active: boolean;
}

export interface MosqueDocument {
  id: string;
  mosqueId: string;
  title: string;
  fileName: string;
  category: 'SK_DKM' | 'SURAT_PERMOHONAN' | 'FOTO_MASJID' | 'DOKUMENTASI_LOKASI';
  uploadedAt: string;
  verified: boolean;
  fileSize: string;
}

export interface GalleryItem {
  id: string;
  mosqueId: string;
  title: string;
  caption: string;
  type: 'FOTO' | 'VIDEO';
  mediaUrl: string;
  date: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  category: 'Program' | 'Edukasi' | 'Kegiatan';
  publishedAt: string;
  readMinutes: number;
  excerpt: string;
  content: string;
  imageUrl: string;
}

export type ArticleCategory =
  | 'Program WiFi'
  | 'Ramadhan & Tadarusan'
  | 'Manfaat Masjid'
  | 'Komunitas';

export interface ArticleSection {
  heading: string;
  body: string;
}

export interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  category: ArticleCategory;
  publishedAt: string;
  readMinutes: number;
  author: string;
  imageUrl: string;
  excerpt: string;
  highlights: string[];
  sections: ArticleSection[];
}

export type NotificationScope =
  | 'PUBLIC'
  | 'MOSQUE'
  | 'CAMPAIGN'
  | 'ISP'
  | 'SPONSOR'
  | 'GEO'
  | 'FINANCE'
  | 'SUPPORT'
  | 'ADMIN';

export interface NotificationItem {
  id: string;
  scope: NotificationScope;
  category:
    | 'Kampanye'
    | 'Layanan'
    | 'Sistem'
    | 'Artikel'
    | 'Penugasan'
    | 'Program'
    | 'Keuangan'
    | 'Tiket'
    | 'Operasional';
  title: string;
  message: string;
  detailBody?: string;
  timeLabel: string;
  group: 'Hari ini' | 'Kemarin' | 'Sebelumnya';
  read: boolean;
  href?: string;
  ctaLabel?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: 'Umum' | 'Rumah Tangga' | 'Masjid' | 'Privasi';
}

export interface SupportTicket {
  id: string;
  name: string;
  contact: string;
  roleType: 'Warga / Rumah Tangga' | 'Pengurus Masjid' | 'Calon Sponsor / Mitra';
  subject: string;
  message: string;
  createdAt: string;
  status: 'Diterima' | 'Diproses';
}

export type IspVerificationStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'CHANGES_REQUIRED'
  | 'REJECTED'
  | 'SUSPENDED';

export type IspJobStatus = 'BARU' | 'BERJALAN' | 'SELESAI';

export type IspJobStage =
  | 'VERIFIKASI_PENUGASAN'
  | 'SURVEY_LOKASI'
  | 'PERSIAPAN_INSTALASI'
  | 'INSTALASI_PERANGKAT'
  | 'UJI_COBA_AKTIVASI'
  | 'LAYANAN_AKTIF';

export interface IspDocument {
  id: string;
  title: string;
  subtitle: string;
  fileName: string;
  fileSize: string;
  required: boolean;
  uploaded: boolean;
  verified: boolean;
}

export interface IspPackage {
  id: string;
  name: string;
  speedMbps: number;
  monthlyPriceIdr: number;
  installFeeIdr: number;
  serviceType: 'FTTH' | 'FWA' | 'Bisnis';
}

export interface IspTeamMember {
  id: string;
  name: string;
  role: 'ISP Admin' | 'ISP Operator' | 'Teknisi Lapangan';
  phone: string;
  email: string;
  active: boolean;
}

export interface IspPartner {
  id: string;
  companyName: string;
  businessType: string;
  nibNumber: string;
  email: string;
  phone: string;
  verificationStatus: IspVerificationStatus;
  coverageRegions: string[];
  serviceTypes: string[];
  monthlyCapacityLabel: string;
  slaPercent: number;
  documents: IspDocument[];
  packages: IspPackage[];
  teamMembers: IspTeamMember[];
}

export interface IspCoverageZone {
  id: string;
  ispId: string;
  city: string;
  district: string;
  status: 'AKTIF' | 'EKSPANSI' | 'BELUM_TERSEDIA';
  serviceTypes: string[];
  lat: number;
  lng: number;
  notes: string;
}

export interface IspAssignedLead {
  id: string;
  maskedName: string;
  district: string;
  village: string;
  packagePreference: string;
  coverageResult: 'MENUNGGU' | 'LAYAK_FIBER' | 'COVERAGE_TERBATAS' | 'TIDAK_TERJANGKAU';
  offerSent: boolean;
  customerDecision: 'PENDING' | 'ACCEPTED' | 'DECLINED';
}

export interface IspJobEvidence {
  id: string;
  title: string;
  imageUrl: string;
  uploadedAt: string;
}

export interface IspJobTimelineStep {
  stage: IspJobStage;
  label: string;
  timestamp: string | null;
  note?: string;
  done: boolean;
  active?: boolean;
}

export interface IspJob {
  id: string;
  campaignId: string;
  mosqueId: string;
  ispId: string;
  mosqueName: string;
  city: string;
  province: string;
  imageUrl: string;
  targetHouseholds: number;
  periodLabel: string;
  picProgram: string;
  dueDate: string;
  purpose: string;
  allowedFieldsScope: string;
  status: IspJobStatus;
  stage: IspJobStage;
  progressPct: number;
  developmentNotes: string;
  evidenceFiles: IspJobEvidence[];
  timeline: IspJobTimelineStep[];
  assignedLeads: IspAssignedLead[];
}

export interface IspSettlement {
  id: string;
  period: string;
  mosqueName: string;
  activatedHouseholds: number;
  commissionIdr: number;
  status: 'ELIGIBLE' | 'PENDING_VERIFICATION' | 'SETTLED';
  settledAt?: string;
}

export interface CampaignAuditEvent {
  id: string;
  campaignId: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}

// ============================================================================
// 1. PORTAL SPONSORSHIP & CSR MANAGEMENT
// ============================================================================
export type SponsorCategory =
  | 'Perusahaan'
  | 'Yayasan / Lembaga Sosial'
  | 'Pemerintah / BUMN'
  | 'Komunitas / Lainnya';

export type SponsorProgramType =
  | 'Penyediaan WiFi Masjid'
  | 'Infrastruktur & Perangkat'
  | 'Operasional Program'
  | 'Program Edukasi Digital';

export type SponsorSupportForm =
  | 'Pendanaan (Biaya Program)'
  | 'Barang / Perangkat'
  | 'Layanan / In-Kind'
  | 'Kombinasi';

export interface SponsorOrganization {
  id: string;
  name: string;
  category: SponsorCategory;
  supportTypeLabel: string;
  email: string;
  phone: string;
  legalDocName: string;
  legalDocSize: string;
  verified: boolean;
  availableBalanceIdr: number;
  teamMembers: Array<{
    id: string;
    name: string;
    role: string;
    email: string;
    active: boolean;
  }>;
}

export interface SponsorProgram {
  id: string;
  sponsorId: string;
  sponsorName: string;
  title: string;
  programType: SponsorProgramType;
  supportForm: SponsorSupportForm;
  periodStart: string;
  periodEnd: string;
  targetMosques: number;
  estimatedHouseholds: number;
  fundingAmountIdr: number;
  realizedAmountIdr: number;
  realizationPct: number;
  status: 'AKTIF' | 'MENUNGGU_VERIFIKASI' | 'SELESAI';
  restrictedFundsRule: string;
  agreementDocName: string;
  publishedPublicly: boolean;
  matchedMosqueIds: string[];
  activeMosqueCount: number;
  inProgressMosqueCount: number;
  stageProgress: Array<{
    label: string;
    done: number;
    total: number;
  }>;
  activities: Array<{
    id: string;
    title: string;
    date: string;
    detail: string;
    mosqueName: string;
  }>;
  imageUrl: string;
}

// ============================================================================
// 2. PORTAL GEOGRAPHIC & NETWORK INTELLIGENCE
// ============================================================================
export interface GeoRegionMetric {
  id: string;
  name: string;
  province: string;
  priorityTier: 'P1' | 'P2' | 'P3';
  priorityScore: number;
  mosqueCount: number;
  potentialHouseholds: number;
  internetCoveragePct: number;
  activePrograms: number;
  servedPct: number;
  potentialPct: number;
  uncoveredPct: number;
  estimatedNewPoints: number;
  fiberAvailable: boolean;
  cellular4gPct: number;
}

export interface GeoIspComparisonRow {
  id: string;
  regionId: string;
  ispName: string;
  serviceType: 'Internet Rumah' | 'Internet Bisnis / Masjid' | 'FWA / Wireless';
  coveragePct: number;
  speedRange: string;
  avgInstallDays: number;
  activeMosquesCount: number;
}

// ============================================================================
// 3. PORTAL FINANCE MANAGEMENT
// ============================================================================
export type FinanceTransactionKind = 'PENERIMAAN' | 'PENYALURAN';
export type FinanceTransactionCategory =
  | 'Sponsor'
  | 'CSR'
  | 'Lainnya'
  | 'ISP'
  | 'Vendor'
  | 'Operasional';

export interface FinanceTransaction {
  id: string;
  kind: FinanceTransactionKind;
  category: FinanceTransactionCategory;
  partyName: string;
  description: string;
  amountIdr: number;
  dateLabel: string;
  timestamp: string;
  method: string;
  destinationAccount: string;
  referenceCode: string;
  programId?: string;
  status: 'Selesai' | 'Diproses' | 'Menunggu' | 'Reversal';
}

export interface FinanceBudget {
  id: string;
  programTitle: string;
  period: string;
  allocatedIdr: number;
  realizedIdr: number;
  realizationPct: number;
  status: 'Aktif' | 'Rencana' | 'Selesai';
  imageUrl: string;
  lineItems: Array<{
    id: string;
    label: string;
    plannedIdr: number;
    spentIdr: number;
  }>;
}

export interface FinancePayout {
  id: string;
  partnerName: string;
  partnerType: 'ISP' | 'Vendor';
  description: string;
  mosqueCount: number;
  amountIdr: number;
  status: 'Menunggu' | 'Diproses' | 'Selesai';
  requestedBy: string;
  approvedBy?: string | null;
  activationEvidenceVerified: boolean;
  requestedAt: string;
}

export interface FinanceInvoice {
  id: string;
  invoiceNumber: string;
  direction: 'MASUK' | 'KELUAR';
  partnerName: string;
  amountIdr: number;
  dueDate: string;
  status: 'Menunggu' | 'Lunas';
}

export interface FinancePartnerContract {
  id: string;
  name: string;
  partnerType: 'ISP' | 'Vendor' | 'Sponsor';
  contractStatus: string;
  validUntil: string;
  contractValueLabel: string;
}

export interface FinanceReconciliation {
  id: string;
  period: string;
  sourceType: 'Bank/VA' | 'Payout' | 'Program';
  status: 'Selesai' | 'Dalam Proses';
  matchedCount: number;
  bankTotalIdr: number;
  systemTotalIdr: number;
  varianceIdr: number;
  lastRunAt: string;
}

export interface FinanceAuditEntry {
  id: string;
  category: 'Log Aktivitas' | 'Jejak Persetujuan' | 'Dokumen Kepatuhan' | 'Audit Internal' | 'Audit Eksternal';
  title: string;
  actor: string;
  detail: string;
  timestamp: string;
  status: 'Terverifikasi' | 'Tercatat';
}

// ============================================================================
// 4. PORTAL NOTIFICATION & SUPPORT
// ============================================================================
export type PortalTicketStatus = 'Menunggu Respon' | 'Dalam Proses' | 'Selesai';

export interface PortalSupportMessage {
  id: string;
  sender: string;
  senderRole: 'USER' | 'SUPPORT_TEAM';
  message: string;
  timestamp: string;
}

export interface PortalSupportTicket {
  id: string;
  ticketCode: string;
  category:
    | 'Instalasi & Jaringan'
    | 'Program & Kampanye'
    | 'Akun & Akses'
    | 'Dokumen & Verifikasi'
    | 'Keuangan & Sponsor'
    | 'Lainnya';
  title: string;
  description: string;
  attachmentName?: string | null;
  status: PortalTicketStatus;
  createdAt: string;
  messages: PortalSupportMessage[];
}

export interface SystemServiceStatusItem {
  id: string;
  serviceName: string;
  status: 'Operasional' | 'Pemeliharaan' | 'Gangguan';
  uptimeLabel: string;
  note: string;
}

export interface PlatformAnnouncement {
  id: string;
  category: 'Program' | 'Sistem';
  title: string;
  summary: string;
  body: string;
  publishedAt: string;
}

export interface SupportNotificationPrefs {
  programAndCampaign: boolean;
  ticketUpdates: boolean;
  systemAnnouncements: boolean;
  emailSummary: boolean;
  pushNotifications: boolean;
}

// ============================================================================
// 5. PORTAL SUPER ADMIN CONTROL PLANE
// ============================================================================
export type PlatformUserRole =
  | 'Admin Masjid'
  | 'Mitra ISP'
  | 'Sponsor / CSR'
  | 'Operator Wilayah'
  | 'Tim Finance'
  | 'Super Admin';

export interface PlatformUserAccount {
  id: string;
  name: string;
  email: string;
  organization: string;
  role: PlatformUserRole;
  regionScope: string;
  status: 'Aktif' | 'Menunggu' | 'Ditangguhkan';
  mfaEnabled: boolean;
  lastActive: string;
}

export interface PlatformOrganizationRecord {
  id: string;
  name: string;
  orgType: 'Masjid' | 'ISP' | 'Sponsor' | 'Lembaga Sosial';
  city: string;
  status: 'Terverifikasi' | 'Menunggu Verifikasi' | 'Perlu Perbaikan' | 'Ditangguhkan';
  picName: string;
  registeredAt: string;
}

export interface PlatformNationalProgram {
  id: string;
  title: string;
  targetMosques: number;
  reachedMosques: number;
  progressPct: number;
  status: 'Aktif' | 'Draft' | 'Selesai';
  imageUrl: string;
  periodLabel: string;
}

export interface AdminControlAuditLog {
  id: string;
  domain: 'Audit' | 'Keamanan' | 'Kepatuhan';
  action: string;
  actor: string;
  reason: string;
  timestamp: string;
  severity: 'Info' | 'Peringatan' | 'Sensitif';
}

export interface PlatformSystemConfig {
  defaultInterestTarget: number;
  freeWifiMonths: number;
  requireMfaForAdminAndFinance: boolean;
  autoAssignEligibleIsp: boolean;
  publicMaintenanceMode: boolean;
}

export interface SupportFeedbackEntry {
  id: string;
  category: string;
  message: string;
  rating: number;
  createdAt: string;
}

export interface PlatformAdPlacement {
  id: string;
  title: string;
  sponsorName: string;
  placementLabel: 'Sponsor' | 'Iklan Berlabel';
  slotLocation: string;
  targetRegion: string;
  nonPiiCompliant: boolean;
  status: 'Aktif' | 'Ditinjau' | 'Dijeda';
  impressionsCount: number;
}

export interface PrivacyDsrRequest {
  id: string;
  trackingCode: string;
  requestType: 'Penarikan Data' | 'Hapus Persetujuan' | 'Ekspor Data';
  submittedAt: string;
  status: 'Menunggu' | 'Diproses' | 'Selesai';
  note: string;
}



