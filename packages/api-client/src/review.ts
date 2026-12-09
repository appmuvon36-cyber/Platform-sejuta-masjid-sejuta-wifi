import { apiRequest, query } from './http';
import type {
  AdminCampaignView,
  AdminMosqueView,
  AdminRegionView,
  CampaignDecision,
  CampaignDetailView,
  DocumentReview,
  GeoRegionMetrics,
  MosqueDecision,
  RegionAreaCreate,
  RegionCreate,
  RegionUpdate,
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

export function assignMosqueRegion(mosqueId: string, regionId: string): Promise<AdminMosqueView> {
  return apiRequest(`/admin/mosques/${id(mosqueId)}/region`, { method: 'PUT', body: { region_id: regionId } });
}

export function reviewMosqueDocument(mosqueId: string, documentId: string, body: DocumentReview): Promise<void> {
  return apiRequest(`/admin/mosques/${id(mosqueId)}/documents/${id(documentId)}/review`, { method: 'POST', body });
}

export function listAdminRegions(signal?: AbortSignal): Promise<AdminRegionView[]> {
  return apiRequest('/admin/regions', { signal });
}

/** Aggregate readiness per published region the actor may read (no household data). */
export function listGeoRegionMetrics(signal?: AbortSignal): Promise<GeoRegionMetrics[]> {
  return apiRequest('/admin/geo/regions', { signal });
}

export function createRegion(body: RegionCreate): Promise<AdminRegionView> {
  return apiRequest('/admin/regions', { method: 'POST', body });
}

export function updateRegion(regionId: string, body: RegionUpdate): Promise<AdminRegionView> {
  return apiRequest(`/admin/regions/${id(regionId)}`, { method: 'PATCH', body });
}

export function addRegionArea(regionId: string, body: RegionAreaCreate): Promise<AdminRegionView> {
  return apiRequest(`/admin/regions/${id(regionId)}/areas`, { method: 'POST', body });
}

export function removeRegionArea(regionId: string, areaId: string): Promise<AdminRegionView> {
  return apiRequest(`/admin/regions/${id(regionId)}/areas/${id(areaId)}`, { method: 'DELETE' });
}

export function listAdminCampaigns(
  filters: { status?: AdminCampaignStatus; q?: string },
  signal?: AbortSignal,
): Promise<AdminCampaignView[]> {
  return apiRequest(`/admin/campaigns${query({ status: filters.status, q: filters.q })}`, { signal });
}

export function decideCampaign(campaignId: string, body: CampaignDecision): Promise<CampaignDetailView> {
  return apiRequest(`/admin/campaigns/${id(campaignId)}/decision`, { method: 'POST', body });
}
