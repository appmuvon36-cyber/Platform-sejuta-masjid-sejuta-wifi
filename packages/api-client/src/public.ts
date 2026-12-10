import { apiPage, apiRequest, query, type Page } from './http';
import type {
  AreaItem,
  PublicCampaignDetail,
  CampaignSummary,
  MosqueDetail,
  MosqueSummary,
  PlatformStats,
  RegionItem,
} from './generated';

export interface AreaFilter {
  q?: string;
  provinceCode?: string;
  cityCode?: string;
  regionCode?: string;
  cursor?: string | null;
  limit?: number;
}

export function getPlatformStats(signal?: AbortSignal): Promise<PlatformStats> {
  return apiRequest<PlatformStats>('/public/platform', { signal });
}

export function listPublicMosques(filter: AreaFilter = {}, signal?: AbortSignal): Promise<Page<MosqueSummary>> {
  return apiPage<MosqueSummary>(
    `/public/mosques${query({
      q: filter.q,
      province_code: filter.provinceCode,
      city_code: filter.cityCode,
      region_code: filter.regionCode,
      limit: filter.limit,
      cursor: filter.cursor,
    })}`,
    signal,
  );
}

export function getPublicMosque(ref: string, signal?: AbortSignal): Promise<MosqueDetail> {
  return apiRequest<MosqueDetail>(`/public/mosques/${encodeURIComponent(ref)}`, { signal });
}

export interface CampaignFilter extends AreaFilter {
  mosqueId?: string;
  acceptingOnly?: boolean;
  /** `closest_to_target` ranks campaigns by fewest valid interests still needed. */
  sort?: 'newest' | 'closest_to_target';
}

export function listPublicCampaigns(
  filter: CampaignFilter = {},
  signal?: AbortSignal,
): Promise<Page<CampaignSummary>> {
  return apiPage<CampaignSummary>(
    `/public/campaigns${query({
      q: filter.q,
      mosque_id: filter.mosqueId,
      province_code: filter.provinceCode,
      city_code: filter.cityCode,
      region_code: filter.regionCode,
      accepting_only: filter.acceptingOnly,
      sort: filter.sort,
      limit: filter.limit,
      cursor: filter.cursor,
    })}`,
    signal,
  );
}

export function getPublicCampaign(ref: string, signal?: AbortSignal): Promise<PublicCampaignDetail> {
  return apiRequest<PublicCampaignDetail>(`/public/campaigns/${encodeURIComponent(ref)}`, { signal });
}

export function listProvinces(signal?: AbortSignal): Promise<AreaItem[]> {
  return apiRequest<AreaItem[]>('/public/geography/provinces', { signal });
}

export function listCities(provinceCode: string, signal?: AbortSignal): Promise<AreaItem[]> {
  return apiRequest<AreaItem[]>(`/public/geography/cities${query({ province_code: provinceCode })}`, { signal });
}

export function listDistricts(cityCode: string, signal?: AbortSignal): Promise<AreaItem[]> {
  return apiRequest<AreaItem[]>(`/public/geography/districts${query({ city_code: cityCode })}`, { signal });
}

export function listVillages(districtCode: string, signal?: AbortSignal): Promise<AreaItem[]> {
  return apiRequest<AreaItem[]>(`/public/geography/villages${query({ district_code: districtCode })}`, { signal });
}

export function listPublishedRegions(signal?: AbortSignal): Promise<RegionItem[]> {
  return apiRequest<RegionItem[]>('/public/regions', { signal });
}
