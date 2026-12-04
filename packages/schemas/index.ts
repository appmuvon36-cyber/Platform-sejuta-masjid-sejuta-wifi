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
  targetValidInterests: number; // Default program: 25
  validInterestsCount: number;
  rawSubmissionsCount: number;
  status: CampaignStatus;
  periodStart: string;
  periodEnd: string;
  assignedIspName: string | null;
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

export interface NotificationItem {
  id: string;
  scope: 'PUBLIC' | 'MOSQUE';
  category: 'Kampanye' | 'Layanan' | 'Sistem' | 'Artikel';
  title: string;
  message: string;
  timeLabel: string;
  group: 'Hari ini' | 'Kemarin' | 'Sebelumnya';
  read: boolean;
  href?: string;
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
