import { apiRequest, newIdempotencyKey } from './http';
import type { AdminCampaignView } from './generated';

export type IspApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'changes_required'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'terminated';

export type IspOperationalStatus = 'onboarding' | 'active' | 'paused' | 'suspended' | 'inactive';

export interface IspRegistryItem {
  id: string;
  organization_id: string;
  organization_name: string;
  application_status: IspApplicationStatus;
  operational_status: IspOperationalStatus;
  partner_code: string | null;
  license_reference: string | null;
  primary_contact: string | null;
  support_contact: string | null;
  risk_tier: 'low' | 'medium' | 'high' | null;
  submitted_at: string | null;
  approval_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IspDecisionResult {
  id: string;
  application_status: IspApplicationStatus;
  operational_status: IspOperationalStatus;
  approval_at: string | null;
  updated_at: string;
}

export function listIspApplications(
  params: { status?: IspApplicationStatus; limit?: number } = {},
  signal?: AbortSignal,
): Promise<IspRegistryItem[]> {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  const suffix = search.size ? `?${search.toString()}` : '';
  return apiRequest<IspRegistryItem[]>(`/admin/isp/applications${suffix}`, { signal });
}

export function listIspPartners(
  params: { q?: string; limit?: number } = {},
  signal?: AbortSignal,
): Promise<IspRegistryItem[]> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  const suffix = search.size ? `?${search.toString()}` : '';
  return apiRequest<IspRegistryItem[]>(`/admin/isp/partners${suffix}`, { signal });
}

export function approveIspApplication(
  applicationId: string,
  reason?: string,
): Promise<IspDecisionResult> {
  return apiRequest<IspDecisionResult>(
    `/admin/isp/applications/${encodeURIComponent(applicationId)}/approve`,
    { method: 'POST', body: { reason }, idempotencyKey: newIdempotencyKey() },
  );
}

export function rejectIspApplication(
  applicationId: string,
  reason: string,
  reasonCode: string,
): Promise<IspDecisionResult> {
  return apiRequest<IspDecisionResult>(
    `/admin/isp/applications/${encodeURIComponent(applicationId)}/reject`,
    {
      method: 'POST',
      body: { reason, reason_code: reasonCode },
      idempotencyKey: newIdempotencyKey(),
    },
  );
}


export interface PartnerApplicationCreate {
  legal_name: string;
  display_name: string;
  registration_number: string;
  license_reference: string;
  primary_contact: string;
  support_contact?: string | null;
}

export interface PartnerApplicationReceipt {
  id: string;
  organization_id: string;
  organization_name: string;
  application_status: IspApplicationStatus;
  operational_status: IspOperationalStatus;
  created_at: string;
  updated_at: string;
}

export type PartnerDocumentType =
  | 'deed_of_establishment'
  | 'business_license'
  | 'telecom_license'
  | 'tax_registration'
  | 'director_identity'
  | 'data_processing_agreement'
  | 'sla_document'
  | 'other';

export interface PartnerDocumentView {
  id: string;
  document_type: PartnerDocumentType;
  original_filename: string;
  mime_type: 'application/pdf' | 'image/jpeg' | 'image/png';
  file_size_bytes: number;
  scan_status: 'pending' | 'clean' | 'infected' | 'failed';
  review_status: 'pending' | 'approved' | 'rejected' | 'expired';
  review_note: string | null;
  reviewed_at: string | null;
  valid_until: string | null;
  created_at: string;
}

export function submitIspApplication(body: PartnerApplicationCreate): Promise<PartnerApplicationReceipt> {
  return apiRequest<PartnerApplicationReceipt>('/isp/applications', {
    method: 'POST',
    body,
    idempotencyKey: newIdempotencyKey(),
  });
}

export function listMyIspApplications(signal?: AbortSignal): Promise<PartnerApplicationReceipt[]> {
  return apiRequest<PartnerApplicationReceipt[]>('/isp/applications', { signal });
}

export function listIspPartnerDocuments(
  partnerId: string,
  signal?: AbortSignal,
): Promise<PartnerDocumentView[]> {
  return apiRequest<PartnerDocumentView[]>(
    `/admin/isp/partners/${encodeURIComponent(partnerId)}/documents`,
    { signal },
  );
}

export function uploadIspPartnerDocument(
  partnerId: string,
  documentType: PartnerDocumentType,
  file: File,
): Promise<PartnerDocumentView> {
  const params = new URLSearchParams({ document_type: documentType, filename: file.name });
  return apiRequest<PartnerDocumentView>(
    `/admin/isp/partners/${encodeURIComponent(partnerId)}/documents?${params.toString()}`,
    { method: 'POST', file },
  );
}

export function reviewIspPartnerDocument(
  partnerId: string,
  documentId: string,
  body: { decision: 'approved' | 'rejected' | 'expired'; reason: string },
): Promise<PartnerDocumentView> {
  return apiRequest<PartnerDocumentView>(
    `/admin/isp/partners/${encodeURIComponent(partnerId)}/documents/${encodeURIComponent(documentId)}/review`,
    { method: 'POST', body, idempotencyKey: newIdempotencyKey() },
  );
}


export function submitMyIspApplicationForReview(applicationId: string): Promise<IspDecisionResult> {
  return apiRequest<IspDecisionResult>(
    `/isp/applications/${encodeURIComponent(applicationId)}/submit`,
    { method: 'POST', body: {}, idempotencyKey: newIdempotencyKey() },
  );
}


export function startIspApplicationReview(applicationId: string): Promise<IspDecisionResult> {
  return apiRequest<IspDecisionResult>(
    `/admin/isp/applications/${encodeURIComponent(applicationId)}/start-review`,
    { method: 'POST', body: {}, idempotencyKey: newIdempotencyKey() },
  );
}


export interface PartnerDocumentDownloadLink {
  url: string;
  expires_at: string;
}

export function getIspPartnerDocumentDownload(
  partnerId: string,
  documentId: string,
): Promise<PartnerDocumentDownloadLink> {
  return apiRequest<PartnerDocumentDownloadLink>(
    `/admin/isp/partners/${encodeURIComponent(partnerId)}/documents/${encodeURIComponent(documentId)}/download`,
    { method: 'POST', body: {} },
  );
}


export interface ProviderCandidateView {
  partner_id: string;
  partner_code: string;
  organization_name: string;
  campaign_status: string;
  coverage_zone_id: string;
  coverage_source: 'isp_declared' | 'platform_survey' | 'isp_api';
  capacity_notes: string | null;
  package_id: string | null;
  package_code: string | null;
  package_name: string | null;
  download_speed_mbps: string | null;
  upload_speed_mbps: string | null;
  monthly_price: string | null;
  installation_fee: string | null;
  currency: string | null;
  contract_id: string | null;
  sla_reference_available: boolean;
  selection_eligible: boolean;
  blockers: string[];
}

export function getProviderCandidates(
  campaignId: string,
  signal?: AbortSignal,
): Promise<ProviderCandidateView[]> {
  const params = new URLSearchParams({ campaign_id: campaignId });
  return apiRequest<ProviderCandidateView[]>(
    `/admin/provider-candidates?${params.toString()}`,
    { signal },
  );
}



export function listAllocationCampaigns(
  status?: AdminCampaignView['status'],
  signal?: AbortSignal,
): Promise<AdminCampaignView[]> {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  const suffix = params.size ? `?${params.toString()}` : '';
  return apiRequest<AdminCampaignView[]>(`/admin/campaigns${suffix}`, { signal });
}
