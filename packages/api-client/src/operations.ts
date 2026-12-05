import { apiPage, apiProbe, apiRequest, query, type Page } from './http';
import type {
  AuditEventView,
  QueueItem,
  RoleRequestCreate,
  RoleRequestView,
  RoleView,
  UserDetail,
  UserView,
} from './generated';

const id = encodeURIComponent;

export function listOperationalQueues(signal?: AbortSignal): Promise<QueueItem[]> {
  return apiRequest('/admin/operations/queues', { signal });
}

export function listRoles(signal?: AbortSignal): Promise<RoleView[]> {
  return apiRequest('/admin/roles', { signal });
}

export function searchUsers(filters: { q?: string; staffOnly?: boolean }, signal?: AbortSignal): Promise<UserView[]> {
  return apiRequest(`/admin/users${query({ q: filters.q, staff_only: filters.staffOnly })}`, { signal });
}

export function getUser(userId: string, signal?: AbortSignal): Promise<UserDetail> {
  return apiRequest(`/admin/users/${id(userId)}`, { signal });
}

export function setUserStatus(userId: string, status: 'active' | 'suspended', reason: string): Promise<UserDetail> {
  return apiRequest(`/admin/users/${id(userId)}/status`, { method: 'PATCH', body: { status, reason } });
}

export function listRoleRequests(status?: string, signal?: AbortSignal): Promise<RoleRequestView[]> {
  return apiRequest(`/admin/role-requests${query({ status })}`, { signal });
}

export function createRoleRequest(body: RoleRequestCreate): Promise<RoleRequestView> {
  return apiRequest('/admin/role-requests', { method: 'POST', body });
}

export function decideRoleRequest(
  requestId: string,
  action: 'approve' | 'reject' | 'cancel',
  reason?: string | null,
): Promise<RoleRequestView> {
  return apiRequest(`/admin/role-requests/${id(requestId)}/${action}`, {
    method: 'POST',
    body: action === 'cancel' ? undefined : { reason: reason ?? null },
  });
}

export function finalizeRoleGrant(approvalRequestId: string): Promise<UserDetail> {
  return apiRequest('/admin/role-assignments', {
    method: 'POST',
    body: { approval_request_id: approvalRequestId },
  });
}

export function revokeRole(assignmentId: string, reason: string): Promise<UserDetail> {
  return apiRequest(`/admin/role-assignments/${id(assignmentId)}`, { method: 'DELETE', body: { reason } });
}

export interface AuditFilters {
  action?: string;
  resourceType?: string;
  outcome?: 'success' | 'denied' | 'failure';
  occurredFrom?: string;
  occurredTo?: string;
}

export function searchAuditEvents(
  filters: AuditFilters,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<AuditEventView>> {
  return apiPage(
    `/admin/audit-events${query({
      action: filters.action,
      resource_type: filters.resourceType,
      outcome: filters.outcome,
      occurred_from: filters.occurredFrom,
      occurred_to: filters.occurredTo,
      cursor,
      limit: 25,
    })}`,
    signal,
  );
}

export interface Readiness {
  status: 'ok' | 'degraded';
  checks: { database: boolean; identity_keys: boolean };
}

/** Live readiness of the API, its database and the identity signing keys. */
export function getReadiness(signal?: AbortSignal): Promise<Readiness> {
  return apiProbe<Readiness>('/health/ready', signal);
}
