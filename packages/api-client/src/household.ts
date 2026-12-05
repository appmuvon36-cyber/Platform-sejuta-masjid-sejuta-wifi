import { apiRequest } from './http';
import type { InterestReceipt, InterestStatus, InterestSubmission, PrivacyNoticeView } from './generated';

export function getCurrentPrivacyNotice(signal?: AbortSignal): Promise<PrivacyNoticeView> {
  return apiRequest<PrivacyNoticeView>('/privacy/notices/current', { signal });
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
