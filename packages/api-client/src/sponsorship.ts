import { apiRequest, query } from './http';
import type {
  AgreementClose,
  AgreementCreate,
  AgreementDetail,
  AgreementUpdate,
  AgreementView,
  AllocationCreate,
  AllocationDecision,
  AllocationView,
  ApplicationCreate,
  ApplicationView,
  ImpactReportCreate,
  ImpactReportView,
  OpportunityView,
  OwnSponsorView,
  PublicSponsorView,
  SponsorAgreementDetail,
  SponsorAgreementView,
  SponsorProfileUpdate,
  SponsorSummary,
  SponsorVerification,
  SponsorView,
} from './generated';

const id = encodeURIComponent;

// --- public and sponsor portal ------------------------------------------------

export function listPublicSponsors(signal?: AbortSignal): Promise<PublicSponsorView[]> {
  return apiRequest('/public/sponsors', { signal });
}

export function submitSponsorApplication(body: ApplicationCreate, idempotencyKey: string): Promise<ApplicationView> {
  return apiRequest('/sponsor/applications', { method: 'POST', body, idempotencyKey });
}

export function listMySponsorApplications(signal?: AbortSignal): Promise<ApplicationView[]> {
  return apiRequest('/sponsor/applications', { signal });
}

export function withdrawSponsorApplication(applicationId: string): Promise<ApplicationView> {
  return apiRequest(`/sponsor/applications/${id(applicationId)}/withdraw`, { method: 'POST' });
}

export function getSponsorSummary(signal?: AbortSignal): Promise<SponsorSummary> {
  return apiRequest('/sponsor/summary', { signal });
}

export function getSponsorOrganization(signal?: AbortSignal): Promise<OwnSponsorView> {
  return apiRequest('/sponsor/organization', { signal });
}

export function updateSponsorOrganization(body: SponsorProfileUpdate): Promise<OwnSponsorView> {
  return apiRequest('/sponsor/organization', { method: 'PUT', body });
}

export function listSponsorAgreements(signal?: AbortSignal): Promise<SponsorAgreementView[]> {
  return apiRequest('/sponsor/agreements', { signal });
}

export function getSponsorAgreement(agreementId: string, signal?: AbortSignal): Promise<SponsorAgreementDetail> {
  return apiRequest(`/sponsor/agreements/${id(agreementId)}`, { signal });
}

export function listSponsorImpactReports(signal?: AbortSignal): Promise<ImpactReportView[]> {
  return apiRequest('/sponsor/impact-reports', { signal });
}

// --- platform sponsorship operators -----------------------------------------------

const ADMIN = '/admin/sponsorship';

export function adminListSponsorApplications(status?: string, signal?: AbortSignal): Promise<ApplicationView[]> {
  return apiRequest(`${ADMIN}/applications${query({ status })}`, { signal });
}

export function decideSponsorApplication(
  applicationId: string,
  decision: 'review' | 'accept' | 'reject',
  note: string | null,
): Promise<ApplicationView> {
  return apiRequest(`${ADMIN}/applications/${id(applicationId)}/${decision}`, {
    method: 'POST',
    body: { note },
  });
}

export function adminListSponsors(status?: string, signal?: AbortSignal): Promise<SponsorView[]> {
  return apiRequest(`${ADMIN}/sponsors${query({ status })}`, { signal });
}

export function verifySponsor(sponsorId: string, body: SponsorVerification): Promise<SponsorView> {
  return apiRequest(`${ADMIN}/sponsors/${id(sponsorId)}/verification`, { method: 'POST', body });
}

export function listSponsorshipOpportunities(signal?: AbortSignal): Promise<OpportunityView[]> {
  return apiRequest(`${ADMIN}/opportunities`, { signal });
}

export function adminListAgreements(
  filters: { status?: string; sponsorId?: string },
  signal?: AbortSignal,
): Promise<AgreementView[]> {
  return apiRequest(`${ADMIN}/agreements${query({ status: filters.status, sponsor_id: filters.sponsorId })}`, {
    signal,
  });
}

export function createAgreement(body: AgreementCreate, idempotencyKey: string): Promise<AgreementView> {
  return apiRequest(`${ADMIN}/agreements`, { method: 'POST', body, idempotencyKey });
}

export function adminGetAgreement(agreementId: string, signal?: AbortSignal): Promise<AgreementDetail> {
  return apiRequest(`${ADMIN}/agreements/${id(agreementId)}`, { signal });
}

export function updateAgreement(agreementId: string, body: AgreementUpdate): Promise<AgreementView> {
  return apiRequest(`${ADMIN}/agreements/${id(agreementId)}`, { method: 'PUT', body });
}

export function activateAgreement(agreementId: string): Promise<AgreementView> {
  return apiRequest(`${ADMIN}/agreements/${id(agreementId)}/activate`, { method: 'POST' });
}

export function closeAgreement(agreementId: string, body: AgreementClose): Promise<AgreementView> {
  return apiRequest(`${ADMIN}/agreements/${id(agreementId)}/close`, { method: 'POST', body });
}

export function adminListAllocations(status?: string, signal?: AbortSignal): Promise<AllocationView[]> {
  return apiRequest(`${ADMIN}/allocations${query({ status })}`, { signal });
}

export function proposeAllocation(
  agreementId: string,
  body: AllocationCreate,
  idempotencyKey: string,
): Promise<AllocationView> {
  return apiRequest(`${ADMIN}/agreements/${id(agreementId)}/allocations`, {
    method: 'POST',
    body,
    idempotencyKey,
  });
}

export function decideAllocation(allocationId: string, body: AllocationDecision): Promise<AllocationView> {
  return apiRequest(`${ADMIN}/allocations/${id(allocationId)}/decision`, { method: 'POST', body });
}

export function releaseAllocation(allocationId: string, note: string): Promise<AllocationView> {
  return apiRequest(`${ADMIN}/allocations/${id(allocationId)}/release`, { method: 'POST', body: { note } });
}

export function createImpactReport(agreementId: string, body: ImpactReportCreate): Promise<ImpactReportView> {
  return apiRequest(`${ADMIN}/agreements/${id(agreementId)}/impact-reports`, { method: 'POST', body });
}

export function changeImpactReport(reportId: string, action: 'publish' | 'withdraw'): Promise<ImpactReportView> {
  return apiRequest(`${ADMIN}/impact-reports/${id(reportId)}/${action}`, { method: 'POST' });
}
