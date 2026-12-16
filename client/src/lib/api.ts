import axios, { type AxiosError } from 'axios'

import type { ApiErrorBody, AuthResponse } from '../types/api'

/*
 * Client HTTP de l'application.
 *
 * - L'access token est gardé EN MÉMOIRE uniquement (jamais dans le localStorage :
 *   un script injecté ne pourrait pas le voler après un rechargement).
 * - Le refresh token est un cookie httpOnly géré par le navigateur.
 * - Sur une erreur 401 TOKEN_EXPIRED, le token est renouvelé puis la requête rejouée,
 *   de façon transparente pour le reste de l'application.
 */

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Ne pas tenter de renouveler le token sur un 401 (routes /auth elles-mêmes) */
    skipAuthRefresh?: boolean
    /** Interne : la requête a déjà été rejouée une fois */
    _retried?: boolean
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  // Envoie le cookie de refresh token (indispensable si l'API est sur un autre domaine)
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

// ─────────────────────────────────────────────
// Access token en mémoire
// ─────────────────────────────────────────────

let accessToken: string | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

// Appelé quand la session ne peut plus être renouvelée (AuthProvider déconnecte l'utilisateur)
let sessionExpiredHandler: (() => void) | null = null

export function onSessionExpired(handler: (() => void) | null): void {
  sessionExpiredHandler = handler
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

// ─────────────────────────────────────────────
// Renouvellement de la session
// ─────────────────────────────────────────────

let refreshInFlight: Promise<AuthResponse> | null = null

/**
 * Exécute fn en exclusion mutuelle entre tous les onglets ouverts (Web Locks API).
 * Le serveur considère la réutilisation d'un refresh token comme un vol : deux onglets
 * qui renouvelleraient en même temps avec le même cookie seraient déconnectés.
 * Avec le verrou, le second onglet attend et utilise le cookie déjà renouvelé.
 */
function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator) {
    return navigator.locks.request('collabtask-auth-refresh', fn)
  }
  return fn()
}

/**
 * Renouvelle l'access token grâce au cookie de refresh token.
 * Un seul appel à la fois : les appels simultanés partagent la même promesse.
 */
export function refreshSession(): Promise<AuthResponse> {
  refreshInFlight ??= withCrossTabLock(async () => {
    const { data } = await api.post<AuthResponse>('/auth/refresh', undefined, {
      skipAuthRefresh: true,
    })
    return data
  })
    .then((data) => {
      setAccessToken(data.accessToken)
      return data
    })
    .finally(() => {
      refreshInFlight = null
    })

  return refreshInFlight
}

// Codes 401 qui signifient que la session est perdue (reconnexion nécessaire)
const SESSION_LOST_CODES = new Set(['TOKEN_INVALID', 'TOKEN_REVOKED', 'TOKEN_MISSING'])

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config
    const status = error.response?.status
    const code = error.response?.data?.error?.code

    if (!config || config.skipAuthRefresh || status !== 401) throw error

    // Token expiré : on renouvelle puis on rejoue la requête une seule fois
    if (code === 'TOKEN_EXPIRED' && !config._retried) {
      config._retried = true
      try {
        await refreshSession()
      } catch {
        setAccessToken(null)
        sessionExpiredHandler?.()
        throw error
      }
      return api(config)
    }

    if (code && SESSION_LOST_CODES.has(code)) {
      setAccessToken(null)
      sessionExpiredHandler?.()
    }

    throw error
  },
)
