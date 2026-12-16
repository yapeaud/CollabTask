import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'

import { onSessionExpired, refreshSession, setAccessToken } from '../lib/api'
import * as authService from '../services/authService'
import type { User } from '../types/api'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'

/**
 * Restauration de la session au chargement de la page, une seule fois.
 * (En développement, React StrictMode exécute les effets deux fois : sans ce partage,
 * deux appels /auth/refresh partiraient et le serveur y verrait une réutilisation.)
 */
let restorePromise: Promise<User | null> | null = null

function restoreSession(): Promise<User | null> {
  restorePromise ??= refreshSession()
    .then((session) => session.user)
    .catch(() => null)
  return restorePromise
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUserState] = useState<User | null>(null)

  const signIn = useCallback((session: { accessToken: string; user: User }) => {
    setAccessToken(session.accessToken)
    setUserState(session.user)
    setStatus('authenticated')
  }, [])

  const signOut = useCallback(() => {
    setAccessToken(null)
    setUserState(null)
    setStatus('anonymous')
  }, [])

  // Au chargement : tente de restaurer la session grâce au cookie de refresh token
  useEffect(() => {
    let cancelled = false
    restoreSession().then((restored) => {
      if (cancelled) return
      if (restored) {
        setUserState(restored)
        setStatus('authenticated')
      } else {
        setStatus('anonymous')
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Session perdue pendant l'utilisation (refresh impossible, mot de passe changé ailleurs...)
  useEffect(() => {
    onSessionExpired(() => {
      signOut()
      // id : un seul message même si plusieurs requêtes échouent en même temps
      toast.error('Votre session a expiré, veuillez vous reconnecter', { id: 'session-expired' })
    })
    return () => onSessionExpired(null)
  }, [signOut])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      async login(email, password) {
        const session = await authService.login(email, password)
        signIn(session)
        return session.user
      },
      async register(input) {
        const session = await authService.register(input)
        signIn(session)
        return session.user
      },
      async logout() {
        try {
          await authService.logout()
        } finally {
          signOut()
        }
      },
      async logoutAll() {
        try {
          await authService.logoutAll()
        } finally {
          signOut()
        }
      },
      setUser: setUserState,
      applySession: signIn,
    }),
    [status, user, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
