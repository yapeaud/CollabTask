import { api } from '../lib/api'
import type { AuthResponse, User } from '../types/api'

// Appels aux routes /api/auth. Les routes de connexion ne déclenchent pas de
// renouvellement automatique (skipAuthRefresh) : un 401 y est une vraie erreur.

export async function login(email: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password }, { skipAuthRefresh: true })
  return data
}

export async function register(input: { email: string; password: string; name?: string }): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/register', input, { skipAuthRefresh: true })
  return data
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout', undefined, { skipAuthRefresh: true })
}

export async function logoutAll(): Promise<number> {
  const { data } = await api.post<{ revokedSessions: number }>('/auth/logout-all')
  return data.revokedSessions
}

export async function getMe(): Promise<User> {
  const { data } = await api.get<{ user: User }>('/auth/me')
  return data.user
}

export async function verifyEmail(token: string): Promise<User> {
  const { data } = await api.post<{ user: User }>('/auth/verify-email', { token }, { skipAuthRefresh: true })
  return data.user
}

export async function resendVerification(): Promise<void> {
  await api.post('/auth/resend-verification')
}

export async function forgotPassword(email: string): Promise<string> {
  const { data } = await api.post<{ message: string }>('/auth/forgot-password', { email }, { skipAuthRefresh: true })
  return data.message
}

export async function resetPassword(token: string, newPassword: string): Promise<string> {
  const { data } = await api.post<{ message: string }>(
    '/auth/reset-password',
    { token, newPassword },
    { skipAuthRefresh: true },
  )
  return data.message
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResponse> {
  const { data } = await api.patch<AuthResponse>('/auth/password', { currentPassword, newPassword })
  return data
}
