import { apiRequest } from './http';
import type {
  AccountCreated,
  AccountCreateRequest,
  ChallengeView,
  EnrollView,
  MeView,
  ProfileUpdate,
  SessionEstablished,
  SessionView,
  StepUpState,
} from './generated';

export function createSession(input: {
  email: string;
  password: string;
  redirectTo?: string | null;
}): Promise<SessionEstablished> {
  return apiRequest<SessionEstablished>('/auth/session', {
    method: 'POST',
    body: {
      grant_type: 'password',
      email: input.email,
      password: input.password,
      redirect_to: input.redirectTo ?? null,
    },
  });
}

export function refreshSession(): Promise<SessionEstablished> {
  return apiRequest<SessionEstablished>('/auth/session/refresh', { method: 'POST' });
}

export function deleteSession(): Promise<null> {
  return apiRequest<null>('/auth/session', { method: 'DELETE' });
}

export function selectActiveOrganization(organizationId: string): Promise<MeView> {
  return apiRequest<MeView>(`/auth/session/organization/${encodeURIComponent(organizationId)}`, {
    method: 'PUT',
  });
}

export function getMe(signal?: AbortSignal): Promise<MeView> {
  return apiRequest<MeView>('/auth/me', { signal });
}

export function getStepUpState(): Promise<StepUpState> {
  return apiRequest<StepUpState>('/auth/step-up/challenge');
}

export function startStepUpChallenge(factorId: string): Promise<ChallengeView> {
  return apiRequest<ChallengeView>('/auth/step-up/challenge', {
    method: 'POST',
    body: { factor_id: factorId },
  });
}

export function verifyStepUp(input: {
  factorId: string;
  challengeId: string;
  code: string;
}): Promise<SessionEstablished> {
  return apiRequest<SessionEstablished>('/auth/step-up/verify', {
    method: 'POST',
    body: { factor_id: input.factorId, challenge_id: input.challengeId, code: input.code },
  });
}

export function enrollTotpFactor(friendlyName: string): Promise<EnrollView> {
  return apiRequest<EnrollView>('/auth/mfa/factors', {
    method: 'POST',
    body: { friendly_name: friendlyName },
  });
}

export function createAccount(input: AccountCreateRequest): Promise<AccountCreated> {
  return apiRequest<AccountCreated>('/auth/accounts', { method: 'POST', body: input });
}

/** The signed-in user changes their own display name. */
export function updateMyProfile(body: ProfileUpdate): Promise<MeView> {
  return apiRequest<MeView>('/auth/me/profile', { method: 'PATCH', body });
}

/** The signed-in user's active sessions across devices. */
export function listMySessions(signal?: AbortSignal): Promise<SessionView[]> {
  return apiRequest<SessionView[]>('/auth/sessions', { signal });
}

/** End one of the signed-in user's other sessions (audited server-side). */
export function revokeMySession(sessionId: string): Promise<null> {
  return apiRequest<null>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}
