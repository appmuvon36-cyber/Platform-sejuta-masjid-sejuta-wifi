import { apiRequest, query } from './http';
import type {
  AdCampaignCreate,
  AdCampaignDetail,
  AdCampaignUpdate,
  AdCampaignView,
  AdEventInput,
  AdEventResult,
  AdPlacementLinkInput,
  AdvertiserInput,
  AdvertiserVerification,
  AdvertiserView,
  CreativeInput,
  PlacementCreate,
  PlacementUpdate,
  PlacementView,
  PublicAdView,
  ReviewDecision,
} from './generated';

const id = encodeURIComponent;

export function listEligibleAds(placement: string, regionId?: string, signal?: AbortSignal): Promise<PublicAdView[]> {
  return apiRequest(`/public/advertisements${query({ placement, region_id: regionId })}`, { signal });
}

export function recordAdEvent(body: AdEventInput): Promise<AdEventResult> {
  return apiRequest('/public/advertisements/events', { method: 'POST', body });
}

const CAMPAIGNS = '/admin/advertisements';
const INVENTORY = '/admin/advertising';

export function listAdCampaigns(status?: string, signal?: AbortSignal): Promise<AdCampaignView[]> {
  return apiRequest(`${CAMPAIGNS}${query({ status })}`, { signal });
}

export function createAdCampaign(body: AdCampaignCreate): Promise<AdCampaignDetail> {
  return apiRequest(CAMPAIGNS, { method: 'POST', body });
}

export function getAdCampaign(adId: string, signal?: AbortSignal): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}`, { signal });
}

export function updateAdCampaign(adId: string, body: AdCampaignUpdate): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}`, { method: 'PATCH', body });
}

export function addAdCreative(adId: string, body: CreativeInput): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}/creatives`, { method: 'POST', body });
}

export function deleteAdCreative(creativeId: string): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/creatives/${id(creativeId)}`, { method: 'DELETE' });
}

export function linkAdPlacement(adId: string, body: AdPlacementLinkInput): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}/placements`, { method: 'POST', body });
}

export function unlinkAdPlacement(linkId: string): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/placements/${id(linkId)}`, { method: 'DELETE' });
}

export function submitAdCampaign(adId: string): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}/submit-review`, { method: 'POST' });
}

export function reviewAdCampaign(adId: string, body: ReviewDecision): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}/review`, { method: 'POST', body });
}

export function changeAdCampaignState(
  adId: string,
  action: 'publish' | 'pause' | 'complete',
): Promise<AdCampaignDetail> {
  return apiRequest(`${CAMPAIGNS}/${id(adId)}/${action}`, { method: 'POST' });
}

export function listAdvertisers(status?: string, signal?: AbortSignal): Promise<AdvertiserView[]> {
  return apiRequest(`${INVENTORY}/advertisers${query({ status })}`, { signal });
}

export function createAdvertiser(body: AdvertiserInput): Promise<AdvertiserView> {
  return apiRequest(`${INVENTORY}/advertisers`, { method: 'POST', body });
}

export function updateAdvertiser(advertiserId: string, body: AdvertiserInput): Promise<AdvertiserView> {
  return apiRequest(`${INVENTORY}/advertisers/${id(advertiserId)}`, { method: 'PUT', body });
}

export function verifyAdvertiser(advertiserId: string, body: AdvertiserVerification): Promise<AdvertiserView> {
  return apiRequest(`${INVENTORY}/advertisers/${id(advertiserId)}/verification`, { method: 'POST', body });
}

export function listPlacements(signal?: AbortSignal): Promise<PlacementView[]> {
  return apiRequest(`${INVENTORY}/placements`, { signal });
}

export function createPlacement(body: PlacementCreate): Promise<PlacementView> {
  return apiRequest(`${INVENTORY}/placements`, { method: 'POST', body });
}

export function updatePlacement(placementId: string, body: PlacementUpdate): Promise<PlacementView> {
  return apiRequest(`${INVENTORY}/placements/${id(placementId)}`, { method: 'PUT', body });
}
