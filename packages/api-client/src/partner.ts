import { apiRequest, newIdempotencyKey } from './http';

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
