import { apiRequest } from './http';
import type {
  AccountCreated,
  AccountCreateRequest,
  ChallengeView,
  EnrollView,
  MeView,
  PasswordStatus,
  PhoneUpdate,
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

/** Own phone number, digits only (no OTP). Mosque managers must set it. */
export function updateMyPhone(body: PhoneUpdate): Promise<MeView> {
  return apiRequest<MeView>('/auth/me/phone', { method: 'PUT', body });
}

/** The signed-in user's active sessions across devices. */
export function listMySessions(signal?: AbortSignal): Promise<SessionView[]> {
  return apiRequest<SessionView[]>('/auth/sessions', { signal });
}

/** End one of the signed-in user's other sessions (audited server-side). */
export function revokeMySession(sessionId: string): Promise<null> {
  return apiRequest<null>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}

/** Ask for a password recovery email (same answer whether or not the account exists). */
export function requestPasswordRecovery(email: string): Promise<PasswordStatus> {
  return apiRequest<PasswordStatus>('/auth/password/recovery', { method: 'POST', body: { email } });
}

/** Set a new password with the token from the recovery email link. */
export function resetPassword(input: {
  recoveryToken: string;
  password: string;
  passwordConfirmation: string;
}): Promise<PasswordStatus> {
  return apiRequest<PasswordStatus>('/auth/password/reset', {
    method: 'POST',
    body: {
      recovery_token: input.recoveryToken,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    },
  });
}

/** The signed-in user changes their password; other sessions are ended. */
export function changeMyPassword(input: {
  currentPassword: string;
  password: string;
  passwordConfirmation: string;
}): Promise<PasswordStatus> {
  return apiRequest<PasswordStatus>('/auth/me/password', {
    method: 'PUT',
    body: {
      current_password: input.currentPassword,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    },
  });
}
