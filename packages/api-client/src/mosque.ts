import { apiRequest } from './http';
import type {
  AreaCodes,
  BoardMemberInput,
  BoardMemberUpdate,
  BoardMemberView,
  CampaignCreateRequest,
  CampaignDetailView,
  CampaignUpdateRequest,
  MosqueCampaignView,
  MosqueMembershipView,
  MosqueProfile,
  MosqueRegistrationRequest,
  MosqueUpdateRequest,
} from './generated';

const id = encodeURIComponent;

export function registerMosque(body: MosqueRegistrationRequest): Promise<MosqueProfile> {
  return apiRequest<MosqueProfile>('/mosque/registrations', { method: 'POST', body });
}

export function getMyMosques(signal?: AbortSignal): Promise<MosqueMembershipView[]> {
  return apiRequest<MosqueMembershipView[]>('/mosque/me', { signal });
}

export function getMosque(mosqueId: string, signal?: AbortSignal): Promise<MosqueProfile> {
  return apiRequest<MosqueProfile>(`/mosques/${id(mosqueId)}`, { signal });
}

export function updateMosque(mosqueId: string, body: MosqueUpdateRequest): Promise<MosqueProfile> {
  return apiRequest<MosqueProfile>(`/mosques/${id(mosqueId)}`, { method: 'PATCH', body });
}

export function submitMosqueVerification(mosqueId: string): Promise<MosqueProfile> {
  return apiRequest<MosqueProfile>(`/mosques/${id(mosqueId)}/submit-verification`, { method: 'POST' });
}

export function listBoardMembers(mosqueId: string, signal?: AbortSignal): Promise<BoardMemberView[]> {
  return apiRequest<BoardMemberView[]>(`/mosques/${id(mosqueId)}/board-members`, { signal });
}

export function addBoardMember(mosqueId: string, body: BoardMemberInput): Promise<BoardMemberView> {
  return apiRequest<BoardMemberView>(`/mosques/${id(mosqueId)}/board-members`, { method: 'POST', body });
}

export function updateBoardMember(
  mosqueId: string,
  memberId: string,
  body: BoardMemberUpdate,
): Promise<BoardMemberView> {
  return apiRequest<BoardMemberView>(`/mosques/${id(mosqueId)}/board-members/${id(memberId)}`, {
    method: 'PATCH',
    body,
  });
}

export function removeBoardMember(mosqueId: string, memberId: string): Promise<null> {
  return apiRequest<null>(`/mosques/${id(mosqueId)}/board-members/${id(memberId)}`, { method: 'DELETE' });
}

export function listMosqueCampaigns(mosqueId: string, signal?: AbortSignal): Promise<MosqueCampaignView[]> {
  return apiRequest<MosqueCampaignView[]>(`/mosques/${id(mosqueId)}/campaigns`, { signal });
}

export function createCampaign(mosqueId: string, body: CampaignCreateRequest): Promise<CampaignDetailView> {
  return apiRequest<CampaignDetailView>(`/mosques/${id(mosqueId)}/campaigns`, { method: 'POST', body });
}

export function getCampaign(campaignId: string, signal?: AbortSignal): Promise<CampaignDetailView> {
  return apiRequest<CampaignDetailView>(`/campaigns/${id(campaignId)}`, { signal });
}

export function updateCampaign(campaignId: string, body: CampaignUpdateRequest): Promise<CampaignDetailView> {
  return apiRequest<CampaignDetailView>(`/campaigns/${id(campaignId)}`, { method: 'PATCH', body });
}

export function replaceEligibilityAreas(campaignId: string, areas: AreaCodes[]): Promise<CampaignDetailView> {
  return apiRequest<CampaignDetailView>(`/campaigns/${id(campaignId)}/eligibility-areas`, {
    method: 'PUT',
    body: { areas },
  });
}

export function submitCampaignReview(campaignId: string): Promise<CampaignDetailView> {
  return apiRequest<CampaignDetailView>(`/campaigns/${id(campaignId)}/submit-review`, { method: 'POST' });
}

export function cancelCampaign(campaignId: string): Promise<CampaignDetailView> {
  return apiRequest<CampaignDetailView>(`/campaigns/${id(campaignId)}/cancel`, { method: 'POST' });
}
