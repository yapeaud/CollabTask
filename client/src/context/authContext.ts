import { createContext } from 'react'

import type { User } from '../types/api'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  login: (email: string, password: string) => Promise<User>
  register: (input: { email: string; password: string; name?: string }) => Promise<User>
  logout: () => Promise<void>
  /** Ferme toutes les sessions (tous les appareils) puis déconnecte */
  logoutAll: () => Promise<void>
  /** Met à jour l'utilisateur affiché (ex : après vérification de l'email) */
  setUser: (user: User) => void
  /** Applique les nouveaux tokens reçus (ex : après un changement de mot de passe) */
  applySession: (session: { accessToken: string; user: User }) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
