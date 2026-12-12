import { apiPage, apiRequest, query, type Page } from './http';
import type {
  AssistedInterestCreate,
  AssistedInterestCreated,
  BulkInterestStatusChange,
  BulkStatusResult,
  HouseholdContactUpdate,
  HouseholdInterestDetail,
  HouseholdInterestRow,
  InterestReceipt,
  InterestStatus,
  InterestStatusChange,
  InterestSubmission,
  NoticeView,
  PrivacyNoticeView,
  ProgramPackageView,
} from './generated';

export function getCurrentPrivacyNotice(signal?: AbortSignal): Promise<PrivacyNoticeView> {
  return apiRequest<PrivacyNoticeView>('/privacy/notices/current', { signal });
}

/** The privacy notice shown where a mosque manager enters their phone number (ADR 0013). */
export function getMosqueManagerPrivacyNotice(signal?: AbortSignal): Promise<NoticeView> {
  return apiRequest<NoticeView>('/privacy/notices/mosque-manager', { signal });
}

/** Paid internet packages a household chooses on the interest form (ADR 0006). */
export function listProgramPackages(signal?: AbortSignal): Promise<ProgramPackageView[]> {
  return apiRequest<ProgramPackageView[]>('/public/program-packages', { signal });
}

export function submitHouseholdInterest(campaignId: string, body: InterestSubmission): Promise<InterestReceipt> {
  return apiRequest<InterestReceipt>(`/public/campaigns/${encodeURIComponent(campaignId)}/household-interests`, {
    method: 'POST',
    body,
  });
}

export function getInterestStatus(publicReference: string, signal?: AbortSignal): Promise<InterestStatus> {
  return apiRequest<InterestStatus>(`/public/household-interests/${encodeURIComponent(publicReference)}`, {
    signal,
  });
}

export type HouseholdInterestState = HouseholdInterestRow['status'];

export interface HouseholdInterestFilters {
  status?: HouseholdInterestState;
  campaignId?: string;
  captureChannel?: HouseholdInterestRow['capture_channel'];
  provinceCode?: string;
  cityCode?: string;
  districtCode?: string;
  phone?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function listHouseholdInterests(
  filters: HouseholdInterestFilters,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<HouseholdInterestRow>> {
  return apiPage(
    `/admin/household-interests${query({
      status: filters.status,
      campaign_id: filters.campaignId,
      capture_channel: filters.captureChannel,
      province_code: filters.provinceCode,
      city_code: filters.cityCode,
      district_code: filters.districtCode,
      phone: filters.phone,
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
      cursor: cursor ?? undefined,
    })}`,
    signal,
  );
}

export function getHouseholdInterest(interestId: string, signal?: AbortSignal): Promise<HouseholdInterestDetail> {
  return apiRequest(`/admin/household-interests/${encodeURIComponent(interestId)}`, { signal });
}

export function createAssistedInterest(body: AssistedInterestCreate): Promise<AssistedInterestCreated> {
  return apiRequest('/admin/household-interests', { method: 'POST', body });
}

export function updateHouseholdContact(interestId: string, body: HouseholdContactUpdate): Promise<HouseholdInterestDetail> {
  return apiRequest(`/admin/household-interests/${encodeURIComponent(interestId)}/contact`, { method: 'PATCH', body });
}

export function changeInterestStatus(interestId: string, body: InterestStatusChange): Promise<HouseholdInterestDetail> {
  return apiRequest(`/admin/household-interests/${encodeURIComponent(interestId)}/status`, { method: 'POST', body });
}

export function bulkChangeInterestStatus(body: BulkInterestStatusChange): Promise<BulkStatusResult> {
  return apiRequest('/admin/household-interests/bulk-status', { method: 'POST', body });
}

export function deleteInterestHousehold(interestId: string): Promise<void> {
  return apiRequest(`/admin/household-interests/${encodeURIComponent(interestId)}/household`, { method: 'DELETE' });
}
