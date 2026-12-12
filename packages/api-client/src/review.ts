import { apiRequest, query } from './http';
import type {
  AdminCampaignUpdate,
  AdminCampaignView,
  AdminMosqueView,
  CampaignDecision,
  CampaignDetailView,
  DocumentReview,
  GeoProvinceMetrics,
  ManagerContact,
  MosqueContactRow,
  MosqueDecision,
  PlatformOverview,
} from './generated';

const id = encodeURIComponent;

export type MosqueVerificationStatus = AdminMosqueView['verification_status'];
export type AdminCampaignStatus = AdminCampaignView['status'];

export function listAdminMosques(
  filters: { status?: MosqueVerificationStatus; q?: string },
  signal?: AbortSignal,
): Promise<AdminMosqueView[]> {
  return apiRequest(`/admin/mosques${query({ verification_status: filters.status, q: filters.q })}`, { signal });
}

export function getAdminMosque(mosqueId: string, signal?: AbortSignal): Promise<AdminMosqueView> {
  return apiRequest(`/admin/mosques/${id(mosqueId)}`, { signal });
}

export function decideMosque(mosqueId: string, body: MosqueDecision): Promise<AdminMosqueView> {
  return apiRequest(`/admin/mosques/${id(mosqueId)}/verification`, { method: 'POST', body });
}

/** Account phone and email of a mosque's active managers (audited read). */
export function listMosqueManagerContacts(mosqueId: string, signal?: AbortSignal): Promise<ManagerContact[]> {
  return apiRequest(`/admin/mosques/${id(mosqueId)}/contacts`, { signal });
}

/** Follow-up list: every mosque with its managers' phone and email (audited read). */
export function listMosqueContacts(
  filters: { status?: MosqueVerificationStatus; q?: string },
  signal?: AbortSignal,
): Promise<MosqueContactRow[]> {
  return apiRequest(`/admin/mosque-contacts${query({ verification_status: filters.status, q: filters.q })}`, { signal });
}

export function reviewMosqueDocument(mosqueId: string, documentId: string, body: DocumentReview): Promise<void> {
  return apiRequest(`/admin/mosques/${id(mosqueId)}/documents/${id(documentId)}/review`, { method: 'POST', body });
}

/** Programme totals over every mosque and campaign, for the Super Admin home and reports. */
export function getPlatformOverview(signal?: AbortSignal): Promise<PlatformOverview> {
  return apiRequest('/admin/overview', { signal });
}

/** Aggregate readiness per province of the mosque address (no household data). */
export function listGeoProvinceMetrics(signal?: AbortSignal): Promise<GeoProvinceMetrics[]> {
  return apiRequest('/admin/geo/provinces', { signal });
}

export function listAdminCampaigns(
  filters: { status?: AdminCampaignStatus; q?: string },
  signal?: AbortSignal,
): Promise<AdminCampaignView[]> {
  return apiRequest(`/admin/campaigns${query({ status: filters.status, q: filters.q })}`, { signal });
}

/** The official team corrects a mosque's campaign form, e.g. the collection deadline (ADR 0015). */
export function updateAdminCampaign(campaignId: string, body: AdminCampaignUpdate): Promise<CampaignDetailView> {
  return apiRequest(`/admin/campaigns/${id(campaignId)}`, { method: 'PATCH', body });
}

export function decideCampaign(campaignId: string, body: CampaignDecision): Promise<CampaignDetailView> {
  return apiRequest(`/admin/campaigns/${id(campaignId)}/decision`, { method: 'POST', body });
}

/** One "Setujui": verifies a pending mosque, then approves and publishes the campaign. */
export function approveCampaign(campaignId: string): Promise<CampaignDetailView> {
  return apiRequest(`/admin/campaigns/${id(campaignId)}/approve`, { method: 'POST' });
}
