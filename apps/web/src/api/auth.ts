import {
  authUserResponseSchema,
  type AcceptInvitationRequest,
  type ChangePasswordRequest,
  type LoginRequest,
  type PublicUser,
  type ResetPasswordRequest,
} from '@duwoh/shared';
import { api } from './client';

export async function login(body: LoginRequest): Promise<PublicUser> {
  const { user } = await api.request('/auth/login', {
    method: 'POST',
    body,
    schema: authUserResponseSchema,
  });
  return user;
}

export function logout(): Promise<void> {
  return api.request('/auth/logout', { method: 'POST' });
}

export async function getMe(): Promise<PublicUser> {
  const { user } = await api.request('/me', { schema: authUserResponseSchema });
  return user;
}

export function forgotPassword(email: string): Promise<void> {
  return api.request('/auth/forgot-password', { method: 'POST', body: { email } });
}

export function resetPassword(body: ResetPasswordRequest): Promise<void> {
  return api.request('/auth/reset-password', { method: 'POST', body });
}

export function acceptInvitation(body: AcceptInvitationRequest): Promise<void> {
  return api.request('/auth/accept-invitation', { method: 'POST', body });
}

export function changePassword(body: ChangePasswordRequest): Promise<void> {
  return api.request('/me/password', { method: 'PATCH', body });
}
